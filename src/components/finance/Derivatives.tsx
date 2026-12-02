'use client';
import { useState } from 'react';
import type { OptionChain, Disclosure, ChainRow } from '@/lib/finance/world';
import { payoff } from '@/lib/finance/world';
import { useMarket, Load, endpoint } from './data';
import { useMarketParam } from './useMarketParam';
import FinanceResearch from './FinanceResearch';
import { HistoryPlot } from './MoneyDesk';
const number = (v: number | null | undefined) =>
  v == null ? '—' : v.toLocaleString(undefined, { maximumFractionDigits: 4 });
export function Derivatives() {
  const [ticker, setTicker] = useMarketParam<string>(
      'underlying',
      'AAPL',
      (v) => /^[A-Z][A-Z.-]{0,9}$/.test(v),
    ),
    [find, setFind] = useState(ticker),
    [offset, setOffset] = useState(0),
    [from, setFrom] = useState(''),
    [to, setTo] = useState('');
  const [side, setSide] = useState<'call' | 'put'>('call'),
    [strike, setStrike] = useState(''),
    [premium, setPremium] = useState(''),
    [units, setUnits] = useState('100'),
    [terminal, setTerminal] = useState(''),
    [chosen, setChosen] = useState('');
  const state = useMarket<OptionChain>(
      endpoint('options', { symbol: ticker, offset: String(offset), from, to }),
      60000,
    ),
    data = state.data;
  const k = Number(strike),
    paid = Number(premium),
    size = Number(units),
    spot = Number(terminal),
    ok =
      !!strike &&
      k > 0 &&
      premium.trim() !== '' &&
      paid >= 0 &&
      Number.isInteger(size) &&
      size >= 1 &&
      size <= 1e8 &&
      Number.isFinite(k + paid + size),
    result =
      ok && terminal.trim() !== '' && Number.isFinite(spot) && spot >= 0
        ? payoff(side, spot, k, paid, size)
        : null;
  function select(r: ChainRow) {
    setStrike(String(r.strike));
    const ask = r[side].ask;
    setPremium(ask == null ? '' : String(ask));
    setTerminal(String(r.strike));
    setChosen(r.expiry);
  }
  function reset() {
    setChosen('');
    setStrike('');
    setPremium('');
    setTerminal('');
  }
  const curve = ok
    ? Array.from({ length: 41 }, (_, i) => {
        const price =
          (i *
            Math.max(k * 1.6, k + paid * 2, Number.isFinite(spot) ? spot : 0)) /
          40;
        return {
          day: 'Spot $' + number(price),
          value: payoff(side, price, k, paid, size),
        };
      })
    : [];
  return (
    <div className="f-stack">
      <section className="f-card">
        <h1>Listed options</h1>
        <form
          className="ft-controls"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^[A-Z][A-Z.-]{0,9}$/.test(find.trim().toUpperCase())) {
              setTicker(find.trim().toUpperCase());
              setOffset(0);
              reset();
            }
          }}
        >
          <label>
            US-listed stock
            <input
              required
              maxLength={10}
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          </label>
          <button className="f-action">Load chain</button>
          <label>
            Expiry from
            <input
              aria-label="Expiry from"
              type="date"
              max={to || undefined}
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setOffset(0);
                reset();
              }}
            />
          </label>
          <label>
            Through
            <input
              aria-label="Expiry through"
              type="date"
              min={from || undefined}
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setOffset(0);
                reset();
              }}
            />
          </label>
          <label>
            Contract
            <select
              value={side}
              onChange={(e) => {
                setSide(e.target.value as 'call' | 'put');
                reset();
              }}
            >
              <option value="call">Calls</option>
              <option value="put">Puts</option>
            </select>
          </label>
        </form>
        <Load state={state}>Nasdaq options</Load>
        {data && (
          <>
            <p className="f-caption">
              {data.lastTrade || 'Underlying trade time unavailable'} ·{' '}
              <a href={data.source} target="_blank" rel="noreferrer">
                Nasdaq option chain ↗
              </a>
            </p>
            <div className="ft-scroll ft-chain">
              <table>
                <thead>
                  <tr>
                    {[
                      'Expiry',
                      'Strike · USD',
                      'Last',
                      'Bid',
                      'Ask',
                      'Volume',
                      'Open interest',
                      'Scenario',
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.expiry + r.strike}>
                      <td>{r.expiry}</td>
                      <td>{number(r.strike)}</td>
                      {(['last', 'bid', 'ask', 'volume', 'oi'] as const).map(
                        (f) => (
                          <td key={f}>{number(r[side][f])}</td>
                        ),
                      )}
                      <td>
                        <button
                          className="f-ghost"
                          aria-label={
                            'Model ' +
                            side +
                            ' at ' +
                            r.strike +
                            ' expiring ' +
                            r.expiry
                          }
                          onClick={() => select(r)}
                        >
                          Model payoff
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.rows.length && (
              <p>No contracts were reported for these dates.</p>
            )}
            <div className="ft-foot">
              <button
                disabled={offset === 0}
                onClick={() => setOffset((n) => Math.max(0, n - 50))}
              >
                Previous strikes
              </button>
              <span>{data.rows.length} strikes shown</span>
              <button
                disabled={offset + 50 >= data.total || !data.rows.length}
                onClick={() => setOffset((n) => n + 50)}
              >
                Next strikes
              </button>
            </div>
            <p className="f-caption">
              Bid and ask are provider snapshots. Nasdaq timestamps the
              underlying trade. Blank quotes have no reported value.
            </p>
          </>
        )}
      </section>
      <div className="f-grid">
        <section className="f-card">
          <h2>Long {side} payoff at expiration</h2>
          <p className="f-caption">
            {chosen ? ticker + ' · ' + chosen + '. ' : ''}Select a strike to use
            its reported ask, or enter your own assumptions. USD before fees.
          </p>
          <div className="ft-controls">
            {(
              [
                ['Strike', strike, setStrike],
                ['Premium per share', premium, setPremium],
                ['Underlying units', units, setUnits],
                ['Spot at expiration', terminal, setTerminal],
              ] as const
            ).map(([label, val, set]) => (
              <label key={label}>
                {label}
                <input
                  type="number"
                  step={label === 'Underlying units' ? '1' : 'any'}
                  min="0"
                  value={val}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
            ))}
          </div>
          {ok && (
            <>
              <div className="ft-metrics">
                <div>
                  <small>Scenario profit / loss</small>
                  <strong>{number(result)} USD</strong>
                </div>
                <div>
                  <small>Break-even spot</small>
                  <strong>
                    {side === 'put' && k < paid
                      ? 'Unreachable'
                      : number(side === 'call' ? k + paid : k - paid)}
                  </strong>
                </div>
                <div>
                  <small>Premium at risk</small>
                  <strong>{number(paid * size)} USD</strong>
                </div>
              </div>
              <HistoryPlot label="Profit / loss in USD" points={curve} />
            </>
          )}
        </section>
        <aside>
          {data && (
            <FinanceResearch
              key={ticker + side + chosen}
              symbol={ticker + ' options'}
              context={{
                snapshot: {
                  symbol: ticker,
                  side,
                  source: data.source,
                  underlyingTrade: data.lastTrade,
                  exampleContracts: data.rows.slice(0, 5),
                  scenario: ok
                    ? {
                        strike: k,
                        premiumPerShare: paid,
                        units: size,
                        expiry: chosen || null,
                        terminalPrice: terminal ? spot : null,
                        pnl: result,
                      }
                    : null,
                },
                links: [{ title: 'Nasdaq options', url: data.source }],
                prompts: [
                  'Explain bid, ask and open interest here',
                  'Explain the payoff and risk of the selected contract',
                ],
              }}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
const registers = [
  ['United States · EDGAR', 'https://www.sec.gov/edgar/search/'],
  ['Canada · SEDAR+', 'https://www.sedarplus.ca/'],
  [
    'European Union · ESMA registers',
    'https://registers.esma.europa.eu/publication/',
  ],
  [
    'United Kingdom · National Storage Mechanism',
    'https://data.fca.org.uk/#/nsm/nationalstoragemechanism',
  ],
  [
    'India · NSE announcements',
    'https://www.nseindia.com/companies-listing/corporate-filings-announcements',
  ],
  ['Hong Kong · HKEXnews', 'https://www.hkexnews.hk/'],
  ['Japan · EDINET', 'https://disclosure2.edinet-fsa.go.jp/'],
  [
    'Australia · ASX announcements',
    'https://www.asx.com.au/markets/trade-our-cash-market/announcements',
  ],
  ['Brazil · CVM filings', 'https://www.gov.br/cvm/pt-br'],
  [
    'Singapore · SGX disclosures',
    'https://www.sgx.com/securities/company-announcements',
  ],
];
export function Institutions() {
  const [input, setInput] = useState(''),
    [query, setQuery] = useState('');
  const s = useMarket<{ items: Disclosure[] }>(
    endpoint('institutions', { q: query }),
    300000,
  );
  return (
    <div className="f-grid">
      <section className="f-card">
        <h1>Institutional disclosures</h1>
        <p className="f-caption">
          US Form 13F reports long holdings as of quarter-end. Managers
          generally have 45 days to file. Open a filing to read its holdings
          table and amendments.
        </p>
        <form
          className="ft-controls"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(input.trim());
          }}
        >
          <label>
            Reporting manager
            <input
              value={input}
              maxLength={90}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Manager name or CIK"
            />
          </label>
          <button className="f-action">Find filings</button>
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setInput('');
              }}
            >
              Clear
            </button>
          )}
        </form>
        <Load state={s}>SEC disclosures</Load>
        {s.data && (
          <>
            <div className="ft-scroll ft-filings">
              <table>
                <thead>
                  <tr>
                    <th>Reporting manager</th>
                    <th>Period ended</th>
                    <th>Filed</th>
                  </tr>
                </thead>
                <tbody>
                  {s.data.items.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <a href={r.url} target="_blank" rel="noreferrer">
                          {r.name} ↗
                        </a>
                      </td>
                      <td>{r.period || '—'}</td>
                      <td>{r.filed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!s.data.items.length && (
              <p>No matching filings in the past 91 days.</p>
            )}
          </>
        )}
        <a
          className="f-caption"
          href="https://www.sec.gov/edgar/search/"
          target="_blank"
          rel="noreferrer"
        >
          Search SEC EDGAR directly ↗
        </a>
      </section>
      <aside className="f-stack">
        <section className="f-card">
          <h2>Company filings by market</h2>
          <ul className="ft-links">
            {registers.map(([name, url]) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer">
                  {name} ↗
                </a>
              </li>
            ))}
          </ul>
        </section>
        {!!s.data?.items.length && (
          <FinanceResearch
            key={query}
            symbol="institutional filings"
            context={{
              snapshot: {
                source: 'SEC EDGAR',
                filings: s.data.items.slice(0, 8),
              },
              links: s.data.items
                .slice(0, 3)
                .map((r) => ({ title: r.name + ' filing', url: r.url })),
              prompts: [
                'What do these filings establish?',
                'Explain the difference between filing date and holdings date',
              ],
            }}
          />
        )}
      </aside>
    </div>
  );
}
