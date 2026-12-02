'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Search, ArrowRight } from '@/components/brand/Icons';
import type { Match } from '@/lib/finance/market';

export function endpoint(view: string, params: Record<string, string> = {}) {
  return '/api/finance?' + new URLSearchParams({ view, ...params });
}
export async function read<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal, cache: 'no-store' });
  const data = await r.json().catch(() => null);
  if (!r.ok || data == null)
    throw new Error(data?.message || 'The data provider could not be reached.');
  return data as T;
}
export function useMarket<T>(url: string | null, interval = 0) {
  const [state, set] = useState<{ url: string; data?: T; error?: string }>({
    url: '',
  });
  const [tick, refresh] = useState(0);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    let pending = false;
    async function load() {
      if (pending || controller.signal.aborted) return;
      pending = true;
      try {
        const data = await read<T>(url!, controller.signal);
        if (!controller.signal.aborted) set({ url: url!, data });
      } catch (e) {
        if (!controller.signal.aborted)
          set((prev) => ({
            url: url!,
            data: prev.url === url ? prev.data : undefined,
            error: e instanceof Error ? e.message : 'Data unavailable.',
          }));
      } finally {
        pending = false;
      }
    }
    function visible() {
      if (document.visibilityState === 'visible') void load();
    }
    void load();
    const timer = interval ? setInterval(visible, interval) : undefined;
    if (interval) document.addEventListener('visibilitychange', visible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [url, interval, tick]);
  return {
    data: state.url === url ? state.data : undefined,
    error: state.url === url ? state.error : undefined,
    loading: !!url && (state.url !== url || (!state.data && !state.error)),
    retry: () => refresh((v) => v + 1),
  };
}
export function Load({
  state,
  children,
}: {
  state: { loading: boolean; error?: string; retry: () => void };
  children?: React.ReactNode;
}) {
  if (state.error)
    return (
      <p className="f-notice" role="status">
        {state.error} <button onClick={state.retry}>Retry</button>
      </p>
    );
  if (state.loading)
    return (
      <p className="f-notice" role="status">
        Loading {children || 'market data'}…
      </p>
    );
  return null;
}
export function TickerSearch({
  label = 'Find a stock, fund or index',
  onPick,
  compact = false,
}: {
  label?: string;
  onPick: (s: string) => void;
  compact?: boolean;
}) {
  const [query, setQuery] = useState(''),
    [term, setTerm] = useState(''),
    [open, setOpen] = useState(false),
    [highlight, setHighlight] = useState(-1);
  const box = useRef<HTMLDivElement>(null),
    seq = useRef(0);
  const [busy, setBusy] = useState(false),
    [problem, setProblem] = useState('');
  const id = React.useId();
  useEffect(() => {
    const t = setTimeout(() => setTerm(query.trim()), 180);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    function close(e: PointerEvent) {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', close);
    return () => {
      seq.current++;
      document.removeEventListener('pointerdown', close);
    };
  }, []);
  const found = useMarket<{ items: Match[] }>(
    term && open ? endpoint('search', { q: term }) : null,
  );
  const items = term === query.trim() ? found.data?.items || [] : [];
  function choose(symbol: string) {
    seq.current++;
    setQuery('');
    setTerm('');
    setOpen(false);
    setProblem('');
    setBusy(false);
    setHighlight(-1);
    onPick(symbol);
  }
  async function submit() {
    const q = query.trim();
    if (!q || busy) return;
    const n = ++seq.current;
    setProblem('');
    setBusy(true);
    try {
      const rows = items.length
        ? items
        : (await read<{ items: Match[] }>(endpoint('search', { q }))).items;
      if (n !== seq.current) return;
      const best =
        rows[highlight] ||
        rows.find((m) => m.symbol === q.toUpperCase()) ||
        rows[0];
      if (best) choose(best.symbol);
      else if (/^[\^A-Z0-9][A-Z0-9.\^=\-]{0,22}$/.test(q.toUpperCase()))
        choose(q.toUpperCase());
      else setProblem('No matching instrument.');
    } catch {
      if (n === seq.current) setProblem('Search is unavailable. Try again.');
    } finally {
      if (n === seq.current) setBusy(false);
    }
  }
  return (
    <div
      ref={box}
      className={'f-search' + (compact ? ' f-search-small' : '')}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Search size={16} />
        <input
          type="search"
          role="combobox"
          aria-label={label}
          placeholder={label}
          aria-autocomplete="list"
          aria-expanded={open && !!query}
          aria-controls={id}
          aria-activedescendant={
            highlight >= 0 ? id + '-' + highlight : undefined
          }
          maxLength={90}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            seq.current++;
            setBusy(false);
            setQuery(e.target.value);
            setOpen(true);
            setHighlight(-1);
            setProblem('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              if (items.length)
                setHighlight(
                  (i) =>
                    (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) %
                    items.length,
                );
            }
          }}
        />
        <button
          type="submit"
          disabled={!query.trim() || busy}
          aria-label={'Search ' + label}
        >
          <ArrowRight size={15} />
        </button>
      </form>
      {open && !!query.trim() && (
        <div className="f-results" role="listbox" id={id}>
          {items.map((m, i) => (
            <button
              key={m.symbol}
              type="button"
              role="option"
              id={id + '-' + i}
              aria-selected={highlight === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(m.symbol)}
            >
              <strong className="ft-asset">
                {m.logo && (
                  <img
                    src={m.logo}
                    loading="lazy"
                    width="18"
                    height="18"
                    alt=""
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                )}
                {m.symbol}
              </strong>
              <span>{m.name}</span>
              <small>{m.exchange}</small>
            </button>
          ))}
          {!items.length && (
            <small>
              {problem ||
                found.error ||
                (found.loading || term !== query.trim()
                  ? 'Searching…'
                  : 'No matches. Enter an exact ticker to look it up.')}
            </small>
          )}
        </div>
      )}
    </div>
  );
}
