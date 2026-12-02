'use client';
import { useState } from 'react';
import { ArrowUpRight, Exposure } from '@/components/brand/Icons';
import type { SectorBoard, SectorRange, Economy } from '@/lib/finance/desks';
import {
  countries,
  type overnightRecord,
  indicators,
  alignedYears,
  priceRisk,
  closeSeries,
  allocation,
  type Metric,
  type Country,
  type Closing,
} from '@/lib/finance/insights';
import {
  price,
  signed,
  type Instrument,
  type FinanceRecord,
  type Quote,
} from '@/lib/finance/market';
import { Load, endpoint, useMarket } from './data';
import { Change, Source } from './FinancePanels';
import SourceReceipt from '../SourceReceipt';

export function Sectors({
  market,
  period,
  choose,
  open,
}: {
  market: 'US' | 'India';
  period: SectorRange;
  choose: (market: 'US' | 'India', period: SectorRange) => void;
  open: (symbol: string, benchmark: string) => void;
}) {
  const state = useMarket<SectorBoard>(
    endpoint('sectors', { region: market, range: period }),
    180000,
  );
  const [sort, setSort] = useState<'leaders' | 'laggards' | 'name'>('leaders');
  const board = state.data;
  const ordered = (board?.items || [])
    .slice()
    .sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : sort === 'leaders'
          ? b.spread - a.spread
          : a.spread - b.spread,
    );
  return (
    <section className="f-card">
      <div className="f-title-row">
        <h2>Sector performance</h2>
        <Source
          href={
            market === 'US'
              ? 'https://www.ssga.com/us/en/intermediary/capabilities/equities/sector-investing/select-sector-etfs'
              : 'https://www.niftyindices.com/indices/equity/sectoral-indices'
          }
        >
          {market === 'US'
            ? 'Select Sector SPDR funds'
            : 'Nifty sector indices'}
        </Source>
      </div>
      <div className="f-inline f-desk-controls">
        <label>
          Sector market
          <select
            aria-label="Sector market"
            value={market}
            onChange={(e) => choose(e.target.value as typeof market, period)}
          >
            <option value="US">United States</option>
            <option>India</option>
          </select>
        </label>
        <label>
          Performance period
          <select
            aria-label="Performance period"
            value={period}
            onChange={(e) => choose(market, e.target.value as SectorRange)}
          >
            <option>1M</option>
            <option>3M</option>
            <option>1Y</option>
          </select>
        </label>
        <label>
          Order sectors
          <select
            aria-label="Order sectors"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
          >
            <option value="leaders">Largest lead</option>
            <option value="laggards">Largest lag</option>
            <option value="name">Name</option>
          </select>
        </label>
      </div>
      <Load state={state}>sector performance</Load>
      {board && (
        <>
          <p className="f-caption">
            {market === 'US'
              ? '11 U.S. sector ETFs'
              : '9 Indian sector indices'}{' '}
            against {board.benchmarkName}. Completed-session price returns from{' '}
            {board.from} through {board.through}. Lead and lag are in percentage
            points.
          </p>
          <div className="f-sector-grid">
            {ordered.map((r) => (
              <article key={r.symbol} className="f-sector-entry">
                <button
                  className="f-sector-tile"
                  onClick={() => open(r.symbol, board.benchmark)}
                >
                  <span>
                    {r.name}
                    <ArrowUpRight size={17} />
                  </span>
                  <strong>
                    <Change value={r.change} />
                  </strong>
                  <span className="f-meter">
                    <i
                      className={r.spread < 0 ? 'negative' : ''}
                      style={{
                        width:
                          Math.max(
                            2,
                            (Math.abs(r.spread) /
                              Math.max(
                                0.1,
                                ...ordered.map((x) => Math.abs(x.spread)),
                              )) *
                              100,
                          ) + '%',
                      }}
                    />
                  </span>
                  <small>
                    {r.spread > 0 ? '+' : ''}
                    {r.spread.toFixed(2)} pp vs {board.benchmark} · {r.symbol}
                  </small>
                </button>
                <a
                  className="f-sector-news"
                  href={
                    '/finance?' +
                    new URLSearchParams({
                      tab: 'news',
                      topic:
                        r.name +
                        ' sector ' +
                        (market === 'US' ? 'United States' : 'India'),
                      edition: market === 'US' ? 'US' : 'IN',
                    })
                  }
                >
                  Sector news <ArrowUpRight size={13} />
                </a>
              </article>
            ))}
          </div>
          {board.missing.length > 0 && (
            <p className="f-notice">
              Incomplete price coverage for {board.missing.join(', ')}.
            </p>
          )}
        </>
      )}
    </section>
  );
}
function Trace({
  points,
}: {
  points: { year: number; value: number; peer?: number }[];
}) {
  if (points.length < 2) return null;
  const years = [...points].sort((a, b) => a.year - b.year),
    vals = years.flatMap((p) =>
      p.peer === undefined ? [p.value] : [p.value, p.peer],
    ),
    min = Math.min(...vals),
    span = Math.max(...vals) - min || 1;
  function line(key: 'value' | 'peer') {
    return years
      .map((p) =>
        [
          3 +
            ((p.year - years[0].year) / (years.at(-1)!.year - years[0].year)) *
              294,
          57 - ((p[key]! - min) / span) * 50,
        ].join(','),
      )
      .join(' ');
  }
  return (
    <svg
      className="f-macro-trend"
      viewBox="0 0 300 63"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M3 57h294" stroke="var(--eq-line)" />
      <polyline
        points={line('value')}
        fill="none"
        stroke="var(--f-copper)"
        strokeWidth="2.2"
        vectorEffect="non-scaling-stroke"
      />
      {years[0].peer !== undefined && (
        <polyline
          points={line('peer')}
          fill="none"
          stroke="var(--eq-muted)"
          strokeDasharray="4 4"
          strokeWidth="1.8"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}
export function EconomyDesk({
  country,
  other,
  choose,
}: {
  country: Country;
  other: Country | '';
  choose: (c: Country, peer: Country | '') => void;
}) {
  const a = useMarket<Economy>(endpoint('economy', { country })),
    b = useMarket<Economy>(
      other ? endpoint('economy', { country: other }) : null,
    );
  const options = (Object.keys(countries) as Country[]).map((c) => (
    <option key={c} value={c}>
      {countries[c]}
    </option>
  ));
  return (
    <section className="f-card">
      <div className="f-title-row">
        <h2>Economic indicators</h2>
        <Source href="https://databank.worldbank.org/source/world-development-indicators">
          World Development Indicators
        </Source>
      </div>
      <div className="f-inline f-desk-controls">
        <label>
          Economy
          <select
            aria-label="Economy"
            value={country}
            onChange={(e) =>
              choose(
                e.target.value as Country,
                e.target.value === other ? '' : other,
              )
            }
          >
            {options}
          </select>
        </label>
        <label>
          Compare economy
          <select
            aria-label="Compare economy"
            value={other}
            onChange={(e) => choose(country, e.target.value as Country | '')}
          >
            <option value="">No comparison</option>
            {options.filter((o) => o.key !== country)}
          </select>
        </label>
      </div>
      <p className="f-caption">
        These are annual observations. Comparisons use the latest year both
        economies report for each indicator. The dashed line shows the
        comparison economy.
      </p>
      <Load state={a}>economic records</Load>
      {other && <Load state={b}>comparison records</Load>}
      {a.data && (!other || b.data) && (
        <div className="f-macro-grid">
          {(Object.keys(indicators) as Metric[]).map((id) => {
            const m = a.data!.items.find((r) => r.id === id),
              peer = b.data?.items.find((r) => r.id === id),
              series = other ? alignedYears(m, peer) : m?.points || [],
              latest = series[0];
            const paired =
              latest && 'peer' in latest && typeof latest.peer === 'number'
                ? latest.peer
                : null;
            return (
              <article className="f-macro" key={id}>
                <h3>{indicators[id].name}</h3>
                <small>{indicators[id].unit}</small>
                {m && latest ? (
                  <>
                    <div className="f-macro-value">
                      <strong>{latest.value.toFixed(2)}%</strong>
                      <span>
                        {countries[country]} · {latest.year}
                      </span>
                    </div>
                    {other && paired !== null && (
                      <small>
                        {countries[other]} {paired.toFixed(2)}% · Difference{' '}
                        {(latest.value - paired).toFixed(2)} pp
                      </small>
                    )}
                    <Trace points={series.slice(0, 10)} />
                    <SourceReceipt
                      evidence={{
                        label: 'Record verified',
                        detail:
                          'World Bank series ' +
                          id +
                          ' returned the displayed country, year and value' +
                          (other ? ' for both economies.' : '.'),
                        checkedAt:
                          other && peer
                            ? [m.checkedAt, peer.checkedAt].sort()[0]
                            : m.checkedAt,
                        period: String(latest.year),
                        sources: [
                          {
                            name: countries[country] + ' data record',
                            url: m.api,
                          },
                          ...(other && peer
                            ? [
                                {
                                  name: countries[other] + ' data record',
                                  url: peer.api,
                                },
                              ]
                            : []),
                          { name: 'Series definition', url: m.source },
                        ],
                      }}
                    />
                    <details className="f-history">
                      <summary>Annual observations</summary>
                      <table>
                        <thead>
                          <tr>
                            <th>Year</th>
                            <th>{countries[country]}</th>
                            {other && <th>{countries[other]}</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {series.slice(0, 10).map((p) => (
                            <tr key={p.year}>
                              <td>{p.year}</td>
                              <td>{p.value.toFixed(2)}%</td>
                              {other && 'peer' in p && (
                                <td>{Number(p.peer).toFixed(2)}%</td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {m.revised && <small>Dataset updated {m.revised}</small>}
                    </details>
                  </>
                ) : (
                  <p className="f-empty">
                    {other
                      ? 'No comparable annual observations were returned.'
                      : 'No annual observations were returned.'}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
export function RiskPanel({ base }: { base: Instrument }) {
  const risk = priceRisk(base);
  if (!risk) return null;
  return (
    <div className="f-risk">
      <h3>Risk and return</h3>
      <dl>
        <div>
          <dt>Period price return</dt>
          <dd>
            <Change value={risk.priceReturn} />
          </dd>
        </div>
        <div>
          <dt>Maximum drawdown</dt>
          <dd>{signed(risk.drawdown)}</dd>
          <small>
            {risk.peak} to {risk.trough}
          </small>
        </div>
        <div>
          <dt>Annualized volatility</dt>
          <dd>
            {risk.volatility === null ? '—' : risk.volatility.toFixed(2) + '%'}
          </dd>
        </div>
      </dl>
      <details className="f-history">
        <summary>How these figures are calculated</summary>
        <p>
          {risk.observations} chart observations from {risk.from} through{' '}
          {risk.through}. Drawdown is the largest peak-to-trough decline in
          closing prices. Volatility uses the sample standard deviation of at
          least 20 daily log returns and {risk.annualSessions} sessions per
          year. Dividends are excluded.
        </p>
      </details>
    </div>
  );
}
export function CloseCheck({ symbol }: { symbol: string }) {
  const active = Object.hasOwn(closeSeries, symbol);
  const s = useMarket<{ item: Closing | null }>(
    active ? endpoint('close', { symbol }) : null,
    300000,
  );
  if (!active) return null;
  return (
    <div className="f-closing">
      <Load state={s}>closing price cross-check</Load>
      {s.data?.item ? (
        <>
          <small>
            Session close · {s.data.item.day} · {price(s.data.item.value)} index
            points
          </small>
          <SourceReceipt evidence={s.data.item.receipt} />
        </>
      ) : (
        s.data && (
          <small>
            A matching recent close is unavailable from the two feeds.
          </small>
        )
      )}
    </div>
  );
}
export function ExposurePanel({
  holdings,
  quotes,
}: {
  holdings: Extract<FinanceRecord, { kind: 'holding' }>[];
  quotes: Quote[];
}) {
  const rows = allocation(holdings, quotes);
  if (!rows.length) return null;
  return (
    <section className="f-risk">
      <h3 className="f-icon-title">
        <Exposure size={20} />
        Holding concentration
      </h3>
      <p className="f-caption">
        Weights use priced holdings within each currency. Session profit or loss
        uses the previous close.
      </p>
      <div className="f-scroll">
        <table>
          <thead>
            <tr>
              <th>Holding</th>
              <th>Currency</th>
              <th>Weight</th>
              <th>Session P/L</th>
              <th>Unrealized P/L</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.currency + r.symbol}>
                <th>{r.symbol}</th>
                <td>{r.currency}</td>
                <td>{r.weight == null ? '—' : r.weight.toFixed(1) + '%'}</td>
                <td>{r.day == null ? '—' : price(r.day, r.currency)}</td>
                <td>{price(r.profit, r.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function OvernightDesk() {
  const state = useMarket<NonNullable<ReturnType<typeof overnightRecord>>>(
      endpoint('overnight'),
      300000,
    ),
    r = state.data;
  return (
    <section className="f-card">
      <div className="f-title-row">
        <h2>U.S. overnight funding</h2>
        <Source href="https://www.newyorkfed.org/markets/reference-rates/effr">
          New York Fed
        </Source>
      </div>
      <Load state={state}>overnight rates</Load>
      {r && (
        <>
          <div className="f-risk">
            <dl>
              <div>
                <dt>Effective federal funds rate</dt>
                <dd>{r.rate.toFixed(2)}%</dd>
                <small>{r.date}</small>
              </div>
              <div>
                <dt>25th–75th percentile</dt>
                <dd>
                  {r.low !== null && r.high !== null
                    ? r.low.toFixed(2) + '–' + r.high.toFixed(2) + '%'
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Transaction volume</dt>
                <dd>{r.volume === null ? '—' : r.volume + 'B USD'}</dd>
              </div>
            </dl>
          </div>
          {r.receipt ? (
            <SourceReceipt evidence={r.receipt} />
          ) : (
            <>
              <small>
                New York Fed observation for {r.date}. A matching FRED figure
                for this date is unavailable.
              </small>
              {r.priorCheck && (
                <div className="f-prior-check">
                  <small>
                    Earlier session · {r.priorCheck.date} ·{' '}
                    {r.priorCheck.rate.toFixed(2)}%
                  </small>
                  <SourceReceipt evidence={r.priorCheck.receipt} />
                </div>
              )}
            </>
          )}
          <details className="f-history">
            <summary>Recent observations</summary>
            <table>
              <thead>
                <tr>
                  <th>Effective date</th>
                  <th>Rate</th>
                </tr>
              </thead>
              <tbody>
                {r.history.map((p: { date: string; rate: number }) => (
                  <tr key={p.date}>
                    <td>{p.date}</td>
                    <td>{p.rate.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
