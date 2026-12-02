'use client';
import FinanceResearch from './FinanceResearch';
import Discussion from './Discussion';
import { editions, type Edition } from '@/lib/finance/world';
import SourceReceipt from '../SourceReceipt';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Financials,
  Filings,
} from '@/components/brand/Icons';
import { endpoint, Load, useMarket } from './data';
import {
  price,
  signed,
  screens,
  type Company,
  type Earnings,
  type Forecast,
  type Headline,
  type Mover,
  type Quote,
  type Screen,
} from '@/lib/finance/market';

export const when = (s: string | null | undefined, zone?: string) =>
  s
    ? new Intl.DateTimeFormat(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: zone,
        timeZoneName: 'short',
      }).format(new Date(s))
    : 'Time unavailable';
export function Source({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a className="f-source" target="_blank" rel="noreferrer" href={href}>
      {children}{' '}
      <ArrowUpRight className="f-external" aria-hidden="true" size={12} />
    </a>
  );
}
export function Change({ value }: { value: number | null | undefined }) {
  return (
    <span
      className={
        value == null || value === 0 ? '' : value > 0 ? 'f-up' : 'f-down'
      }
    >
      {signed(value)}
    </span>
  );
}
export function NewsList({ items }: { items: Headline[] }) {
  return items.length ? (
    <ul className="f-news">
      {items.map((n) => (
        <li key={n.url}>
          <small>
            {n.publisher}
            {n.date ? ' · ' + when(n.date) : ''}
          </small>
          <a href={n.url} target="_blank" rel="noreferrer">
            {n.title}{' '}
            <ArrowUpRight className="f-external" aria-hidden="true" size={12} />
          </a>
          <Discussion article={n.url} />
        </li>
      ))}
    </ul>
  ) : (
    <p className="f-empty">No headlines were returned for this search.</p>
  );
}
export function NewsPanel({
  symbol,
  query,
  edition,
  change,
}: {
  symbol: string;
  query: string;
  edition: Edition;
  change: (topic: string, edition: Edition) => void;
}) {
  const [text, setText] = useState(query);
  const [publisher, setPublisher] = useState(''),
    [take, setTake] = useState(10);
  useEffect(() => {
    setText(query);
    setPublisher('');
    setTake(10);
  }, [query, edition]);
  const state = useMarket<{ items: Headline[]; missing: string[] }>(
    endpoint('reporting', { q: query, region: edition }),
    180000,
  );
  const outlets = Array.from(
    new Set(state.data?.items.map((n) => n.publisher) || []),
  ).sort();
  const visible =
    state.data?.items.filter((n) => !publisher || n.publisher === publisher) ||
    [];
  function pick(q: string) {
    change(q, edition);
    setText(q);
  }
  return (
    <section className="f-card f-wide">
      <div className="f-title-row">
        <h2>Market news</h2>
        <span className="f-caption">
          Yahoo Finance and Google News · Past 10 days
        </span>
      </div>
      <form
        className="f-inline"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) change(text.trim(), edition);
        }}
      >
        <label>
          Topic or ticker
          <input
            value={text}
            maxLength={80}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <label>
          News edition
          <select
            aria-label="News edition"
            value={edition}
            onChange={(e) => change(query, e.target.value as typeof edition)}
          >
            {Object.entries(editions).map(([code, [name]]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button className="f-action" disabled={!text.trim()}>
          Find news
        </button>
      </form>
      <div className="f-pills">
        {[
          'stock market',
          symbol,
          'India markets',
          'central banks',
          'cryptocurrency',
          'energy markets',
          'technology stocks',
          'healthcare industry',
        ].map((t) => (
          <button key={t} aria-pressed={t === query} onClick={() => pick(t)}>
            {t}
          </button>
        ))}
      </div>
      <Load state={state}>headlines</Load>
      {!!state.data?.missing.length && (
        <small>Temporarily unavailable · {state.data.missing.join(', ')}</small>
      )}
      {state.data && (
        <>
          {!!outlets.length && (
            <div className="f-inline f-desk-controls">
              <label>
                Reporting outlet
                <select
                  aria-label="Reporting outlet"
                  value={publisher}
                  onChange={(e) => {
                    setPublisher(e.target.value);
                    setTake(10);
                  }}
                >
                  <option value="">All publishers</option>
                  {outlets.map((outlet) => (
                    <option key={outlet}>{outlet}</option>
                  ))}
                </select>
              </label>
              <small>{visible.length} stories</small>
            </div>
          )}
          <NewsList items={visible.slice(0, take)} />
          {!!visible.length && (
            <details className="ft-study">
              <summary>Ask about these headlines</summary>
              <FinanceResearch
                key={edition + query + publisher}
                symbol={query + ' coverage'}
                context={{
                  snapshot: { edition, headlines: visible.slice(0, 8) },
                  links: visible
                    .slice(0, 3)
                    .map((n) => ({
                      url: n.url,
                      title: n.publisher + ' · ' + n.title,
                    })),
                  prompts: [
                    'Which developments do these headlines report?',
                    'Which claims should I check against an original filing?',
                  ],
                }}
              />
            </details>
          )}
          {visible.length > take && (
            <button className="f-ghost" onClick={() => setTake(take + 10)}>
              Show more headlines
            </button>
          )}
        </>
      )}
    </section>
  );
}
export function Movers({ onPick }: { onPick: (s: string) => void }) {
  const [screen, setScreen] = useState<Screen>('day_gainers');
  const state = useMarket<{ items: Mover[] }>(
    endpoint('movers', { screen }),
    120000,
  );
  return (
    <section className="f-card">
      <div className="f-title-row">
        <h3>U.S. market movers</h3>
        <Source
          href={
            'https://finance.yahoo.com/markets/stocks/' +
            {
              day_gainers: 'gainers',
              day_losers: 'losers',
              most_actives: 'most-active',
            }[screen] +
            '/'
          }
        >
          Screener
        </Source>
      </div>
      <div className="f-pills">
        {Object.entries(screens).map(([s, title]) => (
          <button
            key={s}
            aria-pressed={s === screen}
            onClick={() => setScreen(s as Screen)}
          >
            {title}
          </button>
        ))}
      </div>
      <Load state={state}>market movers</Load>
      {state.data && (
        <ol className="f-movers">
          {state.data.items.slice(0, 9).map((m) => (
            <li key={m.symbol}>
              <button onClick={() => onPick(m.symbol)}>
                <strong>
                  {m.symbol}
                  <small>{m.name}</small>
                </strong>
                <span>
                  {price(m.price, m.currency)}
                  <small>
                    <Change value={m.percent} />
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
export function EarningsPanel({ onPick }: { onPick: (s: string) => void }) {
  const [date, setDate] = useState(() =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date()),
    ),
    [filter, setFilter] = useState('');
  const state = useMarket<{
      items: Earnings[];
      source: string;
      publisher: string;
    }>(endpoint('calendar', { date }), 240000),
    items = (state.data?.items || []).filter((r) =>
      (r.symbol + ' ' + r.name).toLowerCase().includes(filter.toLowerCase()),
    );
  function step(n: number) {
    const d = new Date(date + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    setDate(d.toISOString().slice(0, 10));
  }
  return (
    <section className="f-card f-wide">
      <div className="f-title-row">
        <h2>Earnings calendar</h2>
        {state.data && (
          <Source href={state.data.source}>{state.data.publisher}</Source>
        )}
      </div>
      <p className="f-caption">
        Scheduled U.S. company reports. Session times refer to the U.S. trading
        day.
      </p>
      <div className="f-inline">
        <button aria-label="Previous day" onClick={() => step(-1)}>
          <ArrowLeft size={17} />
        </button>
        <label>
          Reporting date
          <input
            type="date"
            value={date}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value);
            }}
          />
        </label>
        <button aria-label="Next day" onClick={() => step(1)}>
          <ArrowRight size={17} />
        </button>
        <label>
          Filter companies
          <input
            placeholder="Name or ticker"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>
      <Load state={state}>earnings calendar</Load>
      {state.data &&
        (items.length ? (
          <div className="f-scroll">
            <table>
              <thead>
                <tr>
                  {[
                    'Company',
                    'Session',
                    'Fiscal quarter',
                    'EPS forecast',
                    'EPS reported',
                    'Prior-year EPS',
                  ].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((r, i) => (
                  <tr key={r.symbol + i}>
                    <td>
                      <button
                        className="f-link"
                        onClick={() => onPick(r.symbol)}
                      >
                        {r.symbol}
                      </button>
                      <small>{r.name}</small>
                    </td>
                    <td>{r.when}</td>
                    <td>{r.quarter}</td>
                    <td>{r.estimate}</td>
                    <td>{r.reported}</td>
                    <td>{r.lastEPS}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="f-empty">
            {filter
              ? 'No matching company on this date.'
              : 'No earnings were listed for this date.'}
          </p>
        ))}
    </section>
  );
}
export function Forecasts() {
  const state = useMarket<{ items: Forecast[] }>(endpoint('forecasts'), 120000);
  return (
    <section className="f-card f-wide">
      <div className="f-title-row">
        <h2>Market forecasts</h2>
        <Source href="https://polymarket.com/finance">Polymarket</Source>
      </div>
      <p className="f-caption">
        Prices on active finance prediction markets, expressed as implied
        probabilities. Prices change as participants trade.
      </p>
      <Load state={state}>forecast markets</Load>
      {state.data && (
        <div className="f-forecasts">
          {state.data.items.map((f) => (
            <article key={f.url}>
              <small>Updated {when(f.updated)}</small>
              <a href={f.url} rel="noreferrer" target="_blank">
                {f.question}{' '}
                <ArrowUpRight
                  className="f-external"
                  aria-hidden="true"
                  size={12}
                />
              </a>
              {f.outcomes.map((o) => (
                <div key={o.name} className="f-outcome">
                  <span>{o.name}</span>
                  <meter min={0} max={1} value={o.probability} />
                  <b>{(o.probability * 100).toFixed(1)}%</b>
                </div>
              ))}
              {f.end && <small>Closes {when(f.end)}</small>}
            </article>
          ))}
          {!state.data.items.length && (
            <p className="f-empty">No active finance markets were returned.</p>
          )}
        </div>
      )}
    </section>
  );
}
const events: Record<string, string> = {
  AAPL: 'https://www.apple.com/investor/earnings-call/',
  MSFT: 'https://www.microsoft.com/en-us/investor/earnings/',
  NVDA: 'https://investor.nvidia.com/events-and-presentations/events-and-presentations/default.aspx',
  GOOG: 'https://abc.xyz/investor/',
  GOOGL: 'https://abc.xyz/investor/',
  AMZN: 'https://ir.aboutamazon.com/quarterly-results/default.aspx',
  TSLA: 'https://ir.tesla.com/',
  META: 'https://investor.atmeta.com/financials/',
  'RELIANCE.NS': 'https://www.ril.com/investors/financial-reporting',
};
export function CompanyPanel({
  q,
  state,
  period,
  setPeriod,
}: {
  q: Quote;
  state: ReturnType<typeof useMarket<Company>>;
  period: string;
  setPeriod: (p: string) => void;
}) {
  const [tab, setTab] = useState('Overview'),
    [statement, setStatement] = useState('Income statement');
  const info = state.data,
    table =
      info?.statements.find((s) => s.name === statement) || info?.statements[0];
  const external = info?.financialURL || q.source + 'financials/';
  return (
    <section className="f-card">
      <div className="f-title-row">
        <h3>Instrument research</h3>
        <span className="f-caption">{q.symbol}</span>
      </div>
      <div className="f-pills" aria-label="Instrument research">
        {[
          'Overview',
          'Financials',
          'Filings',
          'Earnings history',
          'Headlines',
        ].map((t) => (
          <button aria-pressed={t === tab} key={t} onClick={() => setTab(t)}>
            {t === 'Financials' ? (
              <Financials size={17} />
            ) : t === 'Filings' ? (
              <Filings size={17} />
            ) : null}{' '}
            {t}
          </button>
        ))}
      </div>
      {tab === 'Overview' && (
        <dl className="f-stats">
          {[
            ['Previous close', price(q.previous, q.currency)],
            ['Day range', price(q.low) + ' – ' + price(q.high)],
            ['52-week range', price(q.yearLow) + ' – ' + price(q.yearHigh)],
            ['Volume', price(q.volume, '', true)],
            ['Exchange', q.exchange],
            ['Instrument', q.kind],
            ...(info?.stats || [])
              .filter((s) =>
                /industry|market cap|yield|earnings per share|enterprise value|ratio|dividend/i.test(
                  s.label,
                ),
              )
              .slice(0, 8)
              .map((s) => [s.label, s.value]),
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v || '—'}</dd>
            </div>
          ))}
        </dl>
      )}
      {tab === 'Financials' && (
        <div className="f-toolbar">
          <label>
            Period
            <select
              aria-label="Statement period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="annual">Annual</option>
              <option value="quarterly">Quarterly</option>
            </select>
          </label>
          {info?.statements.length ? (
            <label>
              Statement
              <select
                aria-label="Financial statement"
                value={table?.name}
                onChange={(e) => setStatement(e.target.value)}
              >
                {info.statements.map((s) => (
                  <option key={s.name}>{s.name}</option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      )}
      {tab !== 'Overview' && <Load state={state}>company research</Load>}
      {info && tab === 'Financials' && (
        <>
          {table ? (
            <>
              <p className="f-caption">{info.statementUnits}</p>
              <div className="f-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Metric</th>
                      {table.periods.map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((r, i) => (
                      <tr key={i}>
                        <th>{r.label}</th>
                        {r.values.map((s, j) => (
                          <td key={j}>{s}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="f-empty">
              Detailed statements are unavailable for this listing.
            </p>
          )}
          <Source href={external}>Financial statements</Source>
        </>
      )}
      {info && tab === 'Filings' && (
        <>
          {info.filings.length ? (
            <ul className="f-news">
              {info.filings.map((f) => (
                <li key={f.url}>
                  <small>
                    {f.date} · {f.form}
                  </small>
                  <a href={f.url} target="_blank" rel="noreferrer">
                    {f.title}{' '}
                    <ArrowUpRight
                      className="f-external"
                      aria-hidden="true"
                      size={12}
                    />
                  </a>
                  <SourceReceipt evidence={f.receipt} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="f-empty">
              No SEC filings were returned for this listing.
            </p>
          )}
          {info.filingURL && (
            <Source href={info.filingURL}>All SEC filings</Source>
          )}
          {!info.filingURL && (
            <Source href={events[q.symbol] || q.source}>
              Issuer or listing information
            </Source>
          )}
        </>
      )}
      {info && tab === 'Earnings history' && (
        <>
          {info.earningsNote && (
            <p className="f-caption">{info.earningsNote}</p>
          )}
          {info.reports.length ? (
            <div className="f-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      'Quarter',
                      'Reported',
                      'EPS actual',
                      'Consensus',
                      'Surprise (%)',
                    ].map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {info.reports.map((r) => (
                    <tr key={r.quarter + '-' + r.date}>
                      <td>{r.quarter}</td>
                      <td>{r.date}</td>
                      <td>{r.actual}</td>
                      <td>{r.estimate}</td>
                      <td>{r.surprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="f-empty">
              No earnings history was returned for this listing.
            </p>
          )}
          {events[q.symbol] && (
            <Source href={events[q.symbol]}>
              Issuer earnings releases and events
            </Source>
          )}
        </>
      )}
      {info && tab === 'Headlines' && <NewsList items={info.news} />}
      {!!info?.coverage.length && (
        <small className="f-caption">
          Unavailable from the provider: {info?.coverage.join(', ')}.
        </small>
      )}
    </section>
  );
}
