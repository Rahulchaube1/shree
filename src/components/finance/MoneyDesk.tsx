'use client';
import { useState } from 'react';
import { type FxBook, type Coin, conversion } from '@/lib/finance/world';
import { endpoint, Load, useMarket } from './data';
import { useMarketParam } from './useMarketParam';
import SourceReceipt from '../SourceReceipt';
import FinanceResearch from './FinanceResearch';
const display = (n: number | null, digits = 6) =>
  n == null
    ? '—'
    : new Intl.NumberFormat(undefined, {
        maximumFractionDigits: digits,
        maximumSignificantDigits: 9,
      }).format(n);
const denominations = new Intl.DisplayNames(['en'], { type: 'currency' });
export function HistoryPlot({
  points,
  label,
}: {
  points: { day: string; value: number }[];
  label: string;
}) {
  const [idx, choose] = useState<number | null>(null);
  if (!points.length)
    return <p className="f-caption">No observations in this period.</p>;
  const low = Math.min(...points.map((x) => x.value)),
    high = Math.max(...points.map((x) => x.value)),
    spread = high - low || 1;
  const x = (i: number) => 8 + (584 * i) / Math.max(1, points.length - 1),
    y = (v: number) => 105 - (94 * (v - low)) / spread;
  const selected =
      idx == null ? points.length - 1 : Math.min(idx, points.length - 1),
    p = points[selected];
  return (
    <figure className="ft-plot">
      <figcaption>
        {label} <strong>{display(p.value)}</strong> <time>{p.day}</time>
      </figcaption>
      <svg
        viewBox="0 0 600 117"
        preserveAspectRatio="none"
        role="img"
        aria-label={label}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          choose(
            Math.max(
              0,
              Math.min(
                points.length - 1,
                Math.round(
                  ((e.clientX - rect.left) / rect.width) * (points.length - 1),
                ),
              ),
            ),
          );
        }}
      >
        <path
          d={'M8,106H592 M8,58H592 M8,11H592'}
          stroke="var(--eq-line)"
          fill="none"
        />
        <polyline
          points={points.map((p, i) => x(i) + ',' + y(p.value)).join(' ')}
          stroke="var(--f-copper, #bd784b)"
          strokeWidth="2.4"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={x(selected)}
          x2={x(selected)}
          y1="8"
          y2="107"
          stroke="currentColor"
          opacity=".45"
          strokeDasharray="3 4"
        />
        <circle cx={x(selected)} cy={y(p.value)} r="3.1" fill="currentColor" />
      </svg>
      {points.length > 1 && (
        <>
          <input
            aria-label={'Inspect ' + label}
            type="range"
            min="0"
            max={points.length - 1}
            value={selected}
            onChange={(e) => choose(Number(e.target.value))}
          />
          <div className="ft-foot">
            <small>{points[0].day}</small>
            <small>{points.at(-1)!.day}</small>
          </div>
        </>
      )}
    </figure>
  );
}
function Rates() {
  const [feed, setFeed] = useMarketParam<'ecb' | 'world'>(
      'feed',
      'ecb',
      (v) => v === 'ecb' || v === 'world',
    ),
    [base, setBase] = useMarketParam<string>('base', 'USD', (v) =>
      /^[A-Z]{3}$/.test(v),
    ),
    [quote, setQuote] = useMarketParam<string>('quote', 'INR', (v) =>
      /^[A-Z]{3}$/.test(v),
    ),
    [amount, setAmount] = useState('1000');
  const s = useMarket<FxBook>(endpoint('fx', { feed }), 900000),
    book = s.data,
    day = book?.days.at(-1),
    codes = Object.keys(day?.rates || {}).sort(),
    a = codes.includes(base) ? base : codes[0],
    b = codes.includes(quote) ? quote : codes.find((c) => c !== a) || a;
  const unit = day ? conversion(day, a, b) : null,
    n = Number(amount),
    valid = amount.trim() !== '' && Number.isFinite(n) && n >= 0;
  const history =
    book?.days.flatMap((d) => {
      const rate = conversion(d, a, b);
      return rate === null ? [] : [{ day: d.date, value: rate }];
    }) || [];
  function selector(label: string, value: string, change: (c: string) => void) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={value || ''}
          onChange={(e) => change(e.target.value)}
        >
          {codes.map((c) => (
            <option key={c} value={c}>
              {c} · {denominations.of(c)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div className="f-grid">
      <section className="f-card">
        <h1>Foreign exchange</h1>
        <div className="f-pills">
          {(['ecb', 'world'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={feed === k}
              onClick={() => setFeed(k)}
            >
              {k === 'ecb' ? 'ECB history' : 'Worldwide rates'}
            </button>
          ))}
        </div>
        <Load state={s}>reference exchange rates</Load>
        {day && book && (
          <>
            <div className="ft-controls">
              <label>
                Amount
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              {selector('From', a, setBase)}
              <button
                className="f-ghost"
                onClick={() => {
                  setBase(b);
                  setQuote(a);
                }}
              >
                Swap
              </button>
              {selector('To', b, setQuote)}
            </div>
            <p className="ft-conversion">
              {valid && unit != null
                ? display(n * unit, 5) + ' ' + b
                : 'Enter a valid amount'}
            </p>
            <p>
              1 {a} = {display(unit)} {b}
            </p>
            <p className="f-caption">
              {codes.length} currencies · Reference rates as of {book.asOf} ·{' '}
              <a href={book.source} target="_blank" rel="noreferrer">
                {book.provider} ↗
              </a>
            </p>
            {feed === 'ecb' && unit != null && (
              <SourceReceipt
                evidence={{
                  label: 'Record verified',
                  detail:
                    'Qknows read both currency entries for this publication date from the ECB reference table. The cross rate is the quote entry divided by the base entry. EUR is the reference unit.',
                  period: day.date,
                  checkedAt: book.checkedAt,
                  sources: [
                    {
                      name: 'ECB daily observations (XML)',
                      url: 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml',
                    },
                  ],
                }}
              />
            )}
            {history.length > 1 && (
              <HistoryPlot key={a + b} label={a + ' / ' + b} points={history} />
            )}
            <p className="f-caption">
              The provider publishes daily reference rates. A bank or exchange
              may quote a different rate and charge fees.
            </p>
          </>
        )}
      </section>
      <aside>
        {book && unit != null && (
          <FinanceResearch
            key={a + b + feed}
            symbol={a + ' / ' + b}
            context={{
              snapshot: {
                provider: book.provider,
                source: book.source,
                asOf: book.asOf,
                base: a,
                quote: b,
                rate: unit,
                amount: valid ? n : null,
                conversion: valid ? n * unit : null,
                first: history[0],
                latest: history.at(-1),
              },
              links: [{ title: book.provider, url: book.source }],
              prompts: [
                'Explain this conversion',
                'How did this exchange rate change over the displayed period?',
              ],
            }}
          />
        )}
      </aside>
    </div>
  );
}
function CoinDesk() {
  const [query, setQuery] = useState(''),
    [term, search] = useState(''),
    [page, setPage] = useState(1),
    [chosen, choose] = useState('');
  const s = useMarket<{ items: Coin[] }>(
    endpoint('coins', { q: term, page: String(page) }),
    90000,
  );
  const list = s.data?.items || [],
    coin = list.find((c) => c.id === chosen) || list[0],
    compact = (n: number | null) =>
      n == null
        ? '—'
        : new Intl.NumberFormat(undefined, {
            notation: 'compact',
            maximumFractionDigits: 2,
          }).format(n);
  return (
    <div className="f-grid">
      <section className="f-card">
        <h1>Crypto markets</h1>
        <form
          className="ft-controls"
          onSubmit={(e) => {
            e.preventDefault();
            search(query.trim());
            setPage(1);
            choose('');
          }}
        >
          <label>
            Find a coin or token
            <input
              value={query}
              maxLength={60}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name or symbol"
            />
          </label>
          <button className="f-action">Search coins</button>
          {term && (
            <button
              type="button"
              onClick={() => {
                search('');
                setQuery('');
                setPage(1);
              }}
            >
              Clear
            </button>
          )}
        </form>
        <Load state={s}>coin prices</Load>
        {s.data && (
          <>
            <div className="ft-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      'Asset',
                      'Price · USD',
                      '24h',
                      'Market cap · USD',
                      '24h volume · USD',
                      'Provider time',
                    ].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <button
                          aria-pressed={coin?.id === c.id}
                          className="ft-asset"
                          onClick={() => choose(c.id)}
                        >
                          {c.logo && (
                            <img
                              src={c.logo}
                              alt=""
                              width="24"
                              height="24"
                              loading="lazy"
                            />
                          )}
                          {c.name} <small>{c.symbol}</small>
                        </button>
                      </td>
                      <td>{display(c.price, 8)}</td>
                      <td>
                        {c.change == null ? '—' : c.change.toFixed(2) + '%'}
                      </td>
                      <td>{compact(c.cap)}</td>
                      <td>{compact(c.volume)}</td>
                      <td>
                        {c.asOf
                          ? new Date(c.asOf).toLocaleString()
                          : 'Unavailable'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!list.length && <p>No matching markets were returned.</p>}
            {!term && (
              <div className="ft-foot">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>{' '}
                Page {page}{' '}
                <button
                  disabled={list.length < 35}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
        <p className="f-caption">
          Market data and asset logos by{' '}
          <a href="https://www.coingecko.com/" target="_blank" rel="noreferrer">
            CoinGecko ↗
          </a>
          . Each row shows its latest reported observation.
        </p>
      </section>
      <aside>
        {coin && (
          <FinanceResearch
            key={coin.id}
            symbol={coin.name}
            context={{
              snapshot: { ...coin, currency: 'USD', provider: 'CoinGecko' },
              links: [
                {
                  title: coin.name + ' on CoinGecko',
                  url:
                    'https://www.coingecko.com/en/coins/' +
                    encodeURIComponent(coin.id),
                },
              ],
              prompts: [
                'Summarize the latest price and trading volume',
                'What does market cap tell me here?',
              ],
            }}
          />
        )}
      </aside>
    </div>
  );
}
export default function MoneyDesk() {
  const [mode, setMode] = useMarketParam<string>(
    'desk',
    'Foreign exchange',
    (v) => ['Foreign exchange', 'Crypto markets'].includes(v),
  );
  return (
    <div className="f-stack">
      <div className="f-pills">
        {['Foreign exchange', 'Crypto markets'].map((t) => (
          <button key={t} aria-pressed={mode === t} onClick={() => setMode(t)}>
            {t}
          </button>
        ))}
      </div>
      {mode === 'Foreign exchange' ? <Rates /> : <CoinDesk />}
    </div>
  );
}
