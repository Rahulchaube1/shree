'use client';
import { ExposurePanel } from './MarketInsights';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { accountStorage } from '@/lib/account/browser';
import {
  isTicker,
  price,
  signed,
  valueHoldings,
  type Quote,
  type FinanceRecord,
} from '@/lib/finance/market';
import { TickerSearch, endpoint, read } from './data';

type Entry = Exclude<FinanceRecord, { kind: 'initialized' }>;
type Library = { initialized: boolean; rows: Entry[] };
const path = '/api/finance/library';
function legacy(key: string, fallback: unknown[]) {
  try {
    const raw = accountStorage.getItem(key);
    if (raw !== null) {
      const data = JSON.parse(raw);
      if (Array.isArray(data)) return data;
    }
  } catch {}
  return fallback;
}
async function write(body: object, signal?: AbortSignal): Promise<Library> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.message || 'Your changes could not be saved.');
  return data;
}
export function useLibrary() {
  const [data, setData] = useState<Library>(),
    [err, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [tick, setTick] = useState(0);
  const pending = useRef(false);
  useEffect(() => {
    const c = new AbortController();
    setError('');
    (async () => {
      let lib = await read<Library>(path, c.signal);
      if (!lib.initialized) {
        const watch = legacy('qknow_finance_watchlist', [
          'NVDA',
          'AAPL',
          'MSFT',
          'BTC-USD',
        ])
          .filter((v) => typeof v === 'string' && isTicker(v))
          .slice(0, 100);
        const alerts = legacy('qknow_finance_alerts', [])
          .filter(
            (v: any) =>
              v &&
              isTicker(v.symbol) &&
              Number.isFinite(v.target) &&
              v.target > 0 &&
              ['above', 'below'].includes(v.direction),
          )
          .slice(0, 100)
          .map((v) => ({ ...v, kind: 'alert' }));
        lib = await write({ action: 'initialize', watch, alerts }, c.signal);
      }
      if (!c.signal.aborted) setData(lib);
    })().catch((e) => {
      if (!c.signal.aborted) setError(e.message);
    });
    return () => c.abort();
  }, [tick]);
  async function save(row: Entry, remove = false) {
    if (!data || pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const updated = await write({ action: remove ? 'remove' : 'save', row });
      setData(updated);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return {
    rows: data?.rows || [],
    ready: !!data,
    busy,
    err,
    save,
    retry: () => setTick((n) => n + 1),
  };
}
type AccountLibrary = ReturnType<typeof useLibrary>;
function useLibraryQuotes(symbols: string[]) {
  const key = [...new Set(symbols)].sort().join(',');
  const [state, set] = useState<{
    key: string;
    items: Quote[];
    failed: boolean;
  }>({ key: '', items: [], failed: false });
  useEffect(() => {
    if (!key) return;
    const c = new AbortController();
    const ids = key.split(',');
    let loading = false;
    async function load() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const chunks = [];
        for (let i = 0; i < ids.length; i += 40)
          chunks.push(
            read<{ items: Quote[] }>(
              endpoint('quotes', { symbols: ids.slice(i, i + 40).join(',') }),
              c.signal,
            ),
          );
        const parts = await Promise.all(chunks);
        if (!c.signal.aborted)
          set({ key, items: parts.flatMap((p) => p.items), failed: false });
      } catch {
        if (!c.signal.aborted)
          set((prev) => ({
            key,
            items: prev.key === key ? prev.items : [],
            failed: true,
          }));
      } finally {
        loading = false;
      }
    }
    void load();
    const t = setInterval(load, 60000);
    document.addEventListener('visibilitychange', load);
    return () => {
      c.abort();
      clearInterval(t);
      document.removeEventListener('visibilitychange', load);
    };
  }, [key]);
  return state.key === key ? state : { items: [] as Quote[], failed: false };
}
export function AlertPanel({
  library,
  quote,
}: {
  library: AccountLibrary;
  quote: Quote;
}) {
  const [target, setTarget] = useState(''),
    [direction, setDirection] = useState<'above' | 'below'>('above');
  const rows = library.rows.filter(
    (r): r is Extract<Entry, { kind: 'alert' }> =>
      r.kind === 'alert' && r.symbol === quote.symbol,
  );
  return (
    <section className="f-card">
      <h3>Price alert</h3>
      <p className="f-caption">
        Check a price threshold while Finance is open.
      </p>
      <form
        className="f-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await library.save({
              kind: 'alert',
              symbol: quote.symbol,
              direction,
              target: Number(target),
            })
          )
            setTarget('');
        }}
      >
        <label>
          Notify when {quote.symbol} goes
          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value as typeof direction)}
          >
            <option value="above">At or above</option>
            <option value="below">At or below</option>
          </select>
        </label>
        <label>
          Target ({quote.currency})
          <input
            required
            aria-label="Alert target"
            type="number"
            min="0.00000001"
            step="any"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
        <button
          className="f-action"
          disabled={!library.ready || library.busy || !target}
        >
          Save alert
        </button>
      </form>
      {rows.map((a) => (
        <div key={a.symbol} className="f-item">
          <span>
            {a.direction} {price(a.target, quote.currency)}
          </span>
          <button disabled={library.busy} onClick={() => library.save(a, true)}>
            Remove alert
          </button>
        </div>
      ))}
    </section>
  );
}
export function useAlertNotifications(lib: AccountLibrary) {
  const rows = lib.rows.filter(
      (r): r is Extract<Entry, { kind: 'alert' }> => r.kind === 'alert',
    ),
    { items } = useLibraryQuotes(rows.map((r) => r.symbol));
  const notified = useRef(new Set<string>());
  useEffect(() => {
    const live = new Set<string>();
    for (const a of rows) {
      const key = [a.symbol, a.target, a.direction].join('/');
      const q = items.find((q) => q.symbol === a.symbol);
      if (!q) {
        if (notified.current.has(key)) live.add(key);
        continue;
      }
      const hit =
        a.direction === 'above' ? q.price >= a.target : q.price <= a.target;
      if (hit) {
        live.add(key);
        if (!notified.current.has(key))
          toast(a.symbol + ' reached ' + price(q.price, q.currency), {
            description:
              'Alert set at ' +
              price(a.target, q.currency) +
              ' · ' +
              new Date(q.asOf).toLocaleString(),
          });
      }
    }
    notified.current = live;
  }, [items, rows]);
}
export function Collections({
  kind,
  lib,
  onPick,
}: {
  kind: 'watch' | 'portfolio';
  lib: AccountLibrary;
  onPick: (s: string) => void;
}) {
  const [list, setList] = useState<string>(kind),
    [newName, setNewName] = useState(''),
    [creating, setCreating] = useState(false),
    [selected, setSelected] = useState(''),
    [units, setUnits] = useState(''),
    [cost, setCost] = useState('');
  const lists = lib.rows.filter(
    (r): r is Extract<Entry, { kind: 'list' }> =>
      r.kind === 'list' && r.category === kind,
  );
  const watch = lib.rows.filter(
    (r): r is Extract<Entry, { kind: 'watch' }> =>
      r.kind === 'watch' && r.list === list,
  );
  const holdings = lib.rows.filter(
    (r): r is Extract<Entry, { kind: 'holding' }> =>
      r.kind === 'holding' && r.list === list,
  );
  const { items, failed } = useLibraryQuotes(
    [...watch, ...holdings]
      .map((r) => r.symbol)
      .concat(selected ? [selected] : []),
  );
  const current = items.find((q) => q.symbol === selected);
  const totals = useMemo(
    () => valueHoldings(holdings, items),
    [holdings, items],
  );
  const alerts = lib.rows.filter(
    (r): r is Extract<Entry, { kind: 'alert' }> => r.kind === 'alert',
  );
  const waiting = !lib.ready || lib.busy;
  const reset = () => {
    setSelected('');
    setUnits('');
    setCost('');
  };
  const title = kind === 'watch' ? 'Watchlists' : 'Portfolio';
  return (
    <section className="f-card f-wide">
      <div className="f-title-row">
        <h2>{title}</h2>
        <div className="f-tools">
          <select
            aria-label={title + ' collection'}
            value={list}
            onChange={(e) => {
              setList(e.target.value);
              reset();
            }}
          >
            <option value={kind}>
              {kind === 'watch' ? 'My watchlist' : 'My portfolio'}
            </option>
            {lists.map((l) => (
              <option key={l.list} value={l.list}>
                {l.name}
              </option>
            ))}
          </select>
          <button onClick={() => setCreating(!creating)} disabled={waiting}>
            New {kind === 'watch' ? 'watchlist' : 'portfolio'}
          </button>
        </div>
      </div>
      {creating && (
        <form
          className="f-inline"
          onSubmit={async (e) => {
            e.preventDefault();
            const id = crypto.randomUUID();
            if (
              await lib.save({
                kind: 'list',
                list: id,
                category: kind,
                name: newName.trim(),
              })
            ) {
              setList(id);
              setNewName('');
              setCreating(false);
              reset();
            }
          }}
        >
          <label>
            Collection name
            <input
              autoFocus
              maxLength={50}
              value={newName}
              required
              onChange={(e) => setNewName(e.target.value)}
            />
          </label>
          <button disabled={waiting || !newName.trim()}>
            Create collection
          </button>
        </form>
      )}
      {!lib.ready ? (
        <p className="f-caption">
          {lib.err || 'Opening your finance library…'}
        </p>
      ) : (
        <>
          {kind === 'watch' ? (
            <TickerSearch
              label="Add to watchlist"
              onPick={(s) => {
                void lib.save({ kind: 'watch', list, symbol: s });
              }}
            />
          ) : (
            <>
              <p className="f-caption">
                Track your holdings using quantities and average purchase
                prices. Totals are grouped by listing currency.
              </p>
              <div className="f-totals">
                {totals.map(([currency, t]) => (
                  <div key={currency}>
                    <small>Market value · {currency}</small>
                    <b>{t.priced ? price(t.value, currency) : '—'}</b>
                    <span>
                      Priced cost {t.priced ? price(t.cost, currency) : '—'}
                    </span>
                    <span>
                      Unrealized{' '}
                      {t.priced ? price(t.value - t.cost, currency) : '—'}
                    </span>
                    {t.missing > 0 && (
                      <small>{t.missing} awaiting quotes</small>
                    )}
                  </div>
                ))}
              </div>
              <ExposurePanel holdings={holdings} quotes={items} />
              <TickerSearch
                label="Find a holding"
                onPick={(s) => {
                  setSelected(s);
                  const h = holdings.find((h) => h.symbol === s);
                  setUnits(h ? String(h.units) : '');
                  setCost(h ? String(h.cost) : '');
                }}
              />
              {selected && (
                <form
                  className="f-inline"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      current &&
                      (await lib.save({
                        kind: 'holding',
                        list,
                        symbol: selected,
                        units: Number(units),
                        cost: Number(cost),
                        currency: current.currency,
                      }))
                    )
                      reset();
                  }}
                >
                  <b>{selected}</b>
                  <label>
                    Quantity
                    <input
                      type="number"
                      required
                      min="0.00000001"
                      step="any"
                      value={units}
                      onChange={(e) => setUnits(e.target.value)}
                    />
                  </label>
                  <label>
                    Average cost {current?.currency}
                    <input
                      type="number"
                      required
                      min="0"
                      step="any"
                      value={cost}
                      onChange={(e) => setCost(e.target.value)}
                    />
                  </label>
                  <button
                    className="f-action"
                    disabled={waiting || !current || !units || cost === ''}
                  >
                    Save holding
                  </button>
                  <button type="button" onClick={reset}>
                    Cancel
                  </button>
                </form>
              )}
            </>
          )}
          {(kind === 'watch' ? watch : holdings).length ? (
            <div className="f-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Instrument</th>
                    <th>Last price</th>
                    <th>{kind === 'watch' ? 'Day change' : 'Quantity'}</th>
                    <th>{kind === 'watch' ? 'Quote time' : 'Market value'}</th>
                    <th>Manage</th>
                  </tr>
                </thead>
                <tbody>
                  {(kind === 'watch' ? watch : holdings).map((r) => {
                    const q = items.find((i) => i.symbol === r.symbol);
                    return (
                      <tr key={r.symbol}>
                        <td>
                          <button
                            className="f-link"
                            onClick={() => onPick(r.symbol)}
                          >
                            {r.symbol}
                          </button>
                          <small>{q?.name}</small>
                        </td>
                        <td>
                          {q ? price(q.price, q.currency) : 'Awaiting quote'}
                        </td>
                        <td>
                          {r.kind === 'watch' ? signed(q?.percent) : r.units}
                        </td>
                        <td>
                          {r.kind === 'watch'
                            ? q
                              ? new Date(q.asOf).toLocaleString()
                              : '—'
                            : q && q.currency === r.currency
                              ? price(q.price * r.units, r.currency)
                              : '—'}
                        </td>
                        <td>
                          {r.kind === 'holding' && (
                            <button
                              onClick={() => {
                                setSelected(r.symbol);
                                setUnits(String(r.units));
                                setCost(String(r.cost));
                              }}
                            >
                              Edit
                            </button>
                          )}{' '}
                          <button
                            aria-label={'Remove ' + r.symbol}
                            disabled={waiting}
                            onClick={() => lib.save(r, true)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="f-empty">
              {kind === 'watch'
                ? 'Search above to follow your first instrument.'
                : 'Search for a security to add your first holding.'}
            </p>
          )}
        </>
      )}
      {kind === 'watch' && alerts.length > 0 && (
        <div className="f-saved-alerts">
          <h3>Saved price alerts</h3>
          {alerts.map((a) => (
            <div className="f-item" key={a.symbol}>
              <button className="f-link" onClick={() => onPick(a.symbol)}>
                {a.symbol}
              </button>
              <span>
                {a.direction} {price(a.target)}
              </span>
              <button disabled={waiting} onClick={() => lib.save(a, true)}>
                Remove alert
              </button>
            </div>
          ))}
        </div>
      )}
      {failed && (
        <p className="f-caption">
          Some quotes are unavailable. Finance checks again in a minute.
        </p>
      )}
    </section>
  );
}
