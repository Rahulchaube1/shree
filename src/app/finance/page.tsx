'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Bookmark, Check, Link2, RefreshCw } from '@/components/brand/Icons';
import {
  ranges,
  regions,
  price,
  isTicker,
  type Instrument,
  type Range,
  type Region,
  type Quote,
  type Company,
} from '@/lib/finance/market';
import {
  endpoint,
  Load,
  TickerSearch,
  useMarket,
} from '@/components/finance/data';
import PriceChart from '@/components/finance/PriceChart';
import {
  AlertPanel,
  Collections,
  useAlertNotifications,
  useLibrary,
} from '@/components/finance/FinanceLibrary';
import {
  Change,
  CompanyPanel,
  EarningsPanel,
  Forecasts,
  Movers,
  NewsPanel,
  Source,
  when,
} from '@/components/finance/FinancePanels';
import FinanceResearch from '@/components/finance/FinanceResearch';
import Screener from '@/components/finance/Screener';
import {
  X,
  Compare,
  Markets,
  Screener as ScreenerIcon,
  Watchlists,
  Portfolio,
  Earnings,
  News,
  Forecasts as ForecastIcon,
  Sectors as SectorsIcon,
  Economy,
  Resources,
} from '@/components/brand/Icons';
import {
  RiskPanel,
  OvernightDesk,
  Sectors,
  EconomyDesk,
  CloseCheck,
} from '@/components/finance/MarketInsights';
import { OfficialWire, ResourceDesk } from '@/components/finance/ResearchDesk';
import { countries, type Country } from '@/lib/finance/insights';
import type { SectorRange } from '@/lib/finance/desks';
import { editions, workstationSymbol, type Edition } from '@/lib/finance/world';
import Workstation from '@/components/finance/Workstation';
import MoneyDesk from '@/components/finance/MoneyDesk';
import { Derivatives, Institutions } from '@/components/finance/Derivatives';
import Valuation from '@/components/finance/Valuation';
import Strategy from '@/components/finance/Strategy';
import Discussion from '@/components/finance/Discussion';
import {
  TrendingUp,
  Globe2,
  Sliders,
  Landmark,
} from '@/components/brand/Icons';
import './finance.css';
import './terminal.css';
const tabIcons = {
  Workstation: TrendingUp,
  Money: Globe2,
  Derivatives: Sliders,
  Institutions: Landmark,
  Markets,
  Sectors: SectorsIcon,
  Screener: ScreenerIcon,
  Watchlists,
  Portfolio,
  Earnings,
  News,
  Forecasts: ForecastIcon,
  Economy,
  Resources,
};

const tabs = [
  'Markets',
  'Workstation',
  'Money',
  'Derivatives',
  'Institutions',
  'Sectors',
  'Economy',
  'Screener',
  'Watchlists',
  'Portfolio',
  'Earnings',
  'News',
  'Forecasts',
  'Resources',
] as const;
type View = {
  symbol: string;
  range: Range;
  compare: string;
  tab: (typeof tabs)[number];
  region: Region;
  country: Country;
  peerCountry: Country | '';
  topic: string;
  edition: Edition;
  newsView: 'reporting' | 'official';
};
const initial: View = {
  symbol: 'NVDA',
  range: '1M',
  compare: '',
  tab: 'Markets',
  region: 'US',
  country: 'IND',
  peerCountry: '',
  topic: 'stock market',
  edition: 'US',
  newsView: 'official',
};
function locationView(): View {
  const p = new URLSearchParams(window.location.search);
  const symbol = (p.get('symbol') || '').toUpperCase(),
    peer = (p.get('compare') || '').toUpperCase(),
    r = p.get('range') || '',
    region = p.get('region') || '';
  const primary = p.get('country') || initial.country,
    country = Object.hasOwn(countries, primary)
      ? (primary as Country)
      : initial.country,
    peerCountry = p.get('peerCountry') || '',
    edition = p.get('edition');
  return {
    country,
    peerCountry:
      peerCountry !== country && Object.hasOwn(countries, peerCountry)
        ? (peerCountry as Country)
        : '',
    topic:
      (p.get('topic') || initial.topic).trim().slice(0, 80) || initial.topic,
    newsView:
      p.get('newsView') === 'reporting' ||
      (!p.has('newsView') && (p.has('topic') || p.has('edition')))
        ? 'reporting'
        : 'official',
    edition:
      edition && Object.hasOwn(editions, edition) ? (edition as Edition) : 'US',
    symbol: isTicker(symbol) ? symbol : initial.symbol,
    compare: isTicker(peer) && peer !== (symbol || initial.symbol) ? peer : '',
    range: Object.hasOwn(ranges, r) ? (r as Range) : initial.range,
    region: Object.hasOwn(regions, region)
      ? (region as Region)
      : initial.region,
    tab:
      tabs.find((t) => t.toLowerCase() === p.get('tab')?.toLowerCase()) ||
      initial.tab,
  };
}
function Spark({ values, positive }: { values: number[]; positive: boolean }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const points = values
    .map((v, i) =>
      [
        (i * 100) / (values.length - 1),
        22 - (hi === lo ? 10 : ((v - lo) * 19) / (hi - lo)),
      ].join(','),
    )
    .join(' ');
  return (
    <svg
      viewBox="0 0 100 25"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={positive ? 'f-up' : 'f-down'}
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
function Heatmap({ onPick }: { onPick: (s: string) => void }) {
  const symbols = 'NVDA,AAPL,MSFT,GOOGL,AMZN,META,TSLA,AMD,NFLX,JPM,XOM,LLY';
  const state = useMarket<{ items: Quote[] }>(
    endpoint('quotes', { symbols }),
    90000,
  );
  return (
    <section className="f-card">
      <div className="f-title-row">
        <h3>Stock heatmap</h3>
        <span className="f-caption">U.S. large caps · daily change</span>
      </div>
      <Load state={state} />
      {state.data && (
        <div className="f-heat">
          {state.data.items.map((q) => (
            <button
              key={q.symbol}
              onClick={() => onPick(q.symbol)}
              className={(q.percent || 0) >= 0 ? 'heat-up' : 'heat-down'}
              title={q.name + ' · ' + when(q.asOf, q.zone)}
            >
              <b>{q.symbol}</b>
              <Change value={q.percent} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
export default function FinancePage() {
  const [v, setView] = useState<View>(initial),
    [hydrated, setHydrated] = useState(false),
    [period, setPeriod] = useState('annual');
  useEffect(() => {
    const sync = () => setView(locationView());
    sync();
    setHydrated(true);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  function move(patch: Partial<View>) {
    const next = { ...v, ...patch };
    if (next.compare === next.symbol) next.compare = '';
    const p = new URLSearchParams();
    for (const k of [
      'tab',
      'symbol',
      'range',
      'compare',
      'region',
      'country',
      'peerCountry',
      'topic',
      'edition',
      'newsView',
    ] as const)
      if (next[k] !== initial[k] && next[k])
        p.set(k, k === 'tab' ? next[k].toLowerCase() : next[k]);
    const url = '/finance' + (p.size ? '?' + p : '');
    if (window.location.pathname + window.location.search !== url)
      window.history.pushState(window.history.state, '', url);
    setView(next);
  }
  function pick(symbol: string) {
    move({ symbol, tab: 'Markets' });
  }
  const board = useMarket<{ items: Quote[]; missing: string[] }>(
    hydrated && v.tab === 'Markets'
      ? endpoint('board', { region: v.region })
      : null,
    60000,
  );
  const detail = useMarket<Instrument>(
    hydrated && v.tab === 'Markets'
      ? endpoint('instrument', { symbol: v.symbol, range: v.range })
      : null,
    60000,
  );
  const other = useMarket<Instrument>(
    hydrated && v.tab === 'Markets' && v.compare
      ? endpoint('instrument', { symbol: v.compare, range: v.range })
      : null,
    60000,
  );
  const info = useMarket<Company>(
    hydrated && v.tab === 'Markets'
      ? endpoint('company', { symbol: v.symbol, period })
      : null,
    600000,
  );
  const lib = useLibrary();
  useAlertNotifications(lib);
  const q = detail.data?.quote,
    following = lib.rows.some(
      (r) => r.kind === 'watch' && r.list === 'watch' && r.symbol === v.symbol,
    );
  const chartSymbol = q
    ? workstationSymbol(q.symbol, q.exchange, q.kind)
    : null;
  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Finance link copied.');
    } catch {
      toast.error(
        'Copy the current address from your browser to share this view.',
      );
    }
  }
  return (
    <div className="f-page">
      <header className="f-header">
        <div className="f-brand">
          <img
            src={
              '/brand/qknows/art/' +
              ((
                {
                  Workstation: 'screener',
                  Money: 'economy',
                  Derivatives: 'forecasts',
                  Institutions: 'resources',
                } as Record<string, string>
              )[v.tab] || v.tab.toLowerCase()) +
              '.webp'
            }
            width="84"
            height="68"
            alt=""
          />
          <a href="/finance" aria-label="Qknows Finance home">
            Qknows <span>Finance</span>
          </a>
        </div>
        <TickerSearch onPick={pick} />
        <button onClick={share} className="f-ghost">
          <Link2 size={16} /> Share view
        </button>
      </header>
      <nav className="f-nav" aria-label="Finance sections">
        {tabs.map((t) => {
          const Icon = tabIcons[t];
          return (
            <button
              key={t}
              aria-current={v.tab === t ? 'page' : undefined}
              onClick={() => move({ tab: t })}
            >
              <Icon size={22} />
              {t}
            </button>
          );
        })}
      </nav>
      {v.tab === 'Workstation' && <Workstation />}
      {v.tab === 'Money' && <MoneyDesk />}
      {v.tab === 'Derivatives' && <Derivatives />}
      {v.tab === 'Institutions' && <Institutions />}
      {lib.err && (
        <p className="f-notice" role="alert">
          {lib.err} <button onClick={lib.retry}>Retry library</button>
        </p>
      )}
      {v.tab === 'Markets' && (
        <>
          <section className="f-board">
            <div className="f-title-row">
              <h2>Market overview</h2>
              <button
                className="f-ghost"
                aria-label="Refresh market data"
                onClick={() => {
                  board.retry();
                  detail.retry();
                  other.retry();
                  info.retry();
                }}
              >
                <RefreshCw size={15} /> Refresh
              </button>
            </div>
            <div className="f-pills" aria-label="Markets">
              {(Object.keys(regions) as Region[]).map((r) => (
                <button
                  aria-pressed={v.region === r}
                  key={r}
                  onClick={() => move({ region: r })}
                >
                  {r}
                </button>
              ))}
            </div>
            <Load state={board}>market overview</Load>
            {board.data && (
              <div className="f-quotes">
                {board.data.items.map((item) => (
                  <button
                    key={item.symbol}
                    onClick={() => pick(item.symbol)}
                    title={item.name + ' · ' + when(item.asOf, item.zone)}
                  >
                    <strong>{item.name}</strong>
                    <small>{item.symbol}</small>
                    <div>
                      <b>{price(item.price)}</b>
                      <Change value={item.percent} />
                    </div>
                    <Spark
                      values={item.spark}
                      positive={(item.percent || 0) >= 0}
                    />
                  </button>
                ))}
              </div>
            )}
            {!!board.data?.missing.length && (
              <small className="f-caption">
                Quotes unavailable for {board.data.missing.join(', ')}.
              </small>
            )}
          </section>
          <div className="f-grid">
            <div className="f-stack">
              <section className="f-card f-instrument">
                <div className="f-title-row">
                  <div>
                    <small>
                      {q
                        ? [q.exchange, q.symbol].filter(Boolean).join(' · ')
                        : v.symbol}
                    </small>
                    <h1 className="ft-asset">
                      {q?.logo && (
                        <img
                          key={q.logo}
                          src={q.logo}
                          width="34"
                          height="34"
                          alt=""
                          onError={(e) => {
                            e.currentTarget.hidden = true;
                          }}
                        />
                      )}
                      {q?.name || v.symbol}
                    </h1>
                  </div>
                  <button
                    disabled={!lib.ready || lib.busy || !q}
                    className="f-ghost"
                    aria-pressed={following}
                    onClick={() =>
                      lib.save(
                        { kind: 'watch', list: 'watch', symbol: v.symbol },
                        following,
                      )
                    }
                  >
                    {following ? <Check size={16} /> : <Bookmark size={16} />}{' '}
                    {following ? 'Following' : 'Follow'}
                  </button>
                </div>
                <Load state={detail}>quote and chart</Load>
                {q && detail.data && (
                  <>
                    <div className="f-priceline">
                      <strong>{price(q.price)}</strong>
                      <span>{q.currency}</span>
                      <Change value={q.percent} />
                      <small>session change</small>
                    </div>
                    <div className="f-caption f-asof">
                      <time dateTime={q.asOf}>{when(q.asOf, q.zone)}</time>
                      <span>{q.session}</span>
                      <Source href={q.source}>Yahoo Finance</Source>
                    </div>
                  </>
                )}
                {q && <CloseCheck symbol={q.symbol} />}
                {chartSymbol && (
                  <a
                    className="ft-chart-link"
                    href={
                      '/finance?' +
                      new URLSearchParams({
                        tab: 'workstation',
                        tv: chartSymbol,
                      })
                    }
                  >
                    Open advanced chart ↗
                  </a>
                )}
                <div className="f-ranges" aria-label="Chart range">
                  {(Object.keys(ranges) as Range[]).map((r) => (
                    <button
                      key={r}
                      aria-pressed={v.range === r}
                      onClick={() => move({ range: r })}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <div className="f-compare">
                  <Compare size={19} />
                  <TickerSearch
                    label="Compare an instrument"
                    compact
                    onPick={(s) => move({ compare: s === v.symbol ? '' : s })}
                  />
                  {v.compare && (
                    <button
                      aria-label={'Remove comparison ' + v.compare}
                      onClick={() => move({ compare: '' })}
                    >
                      {v.compare} <X size={14} />
                    </button>
                  )}
                </div>
                {v.compare && <Load state={other}>comparison</Load>}
                {detail.data && (!v.compare || other.data) && (
                  <PriceChart base={detail.data} peer={other.data} />
                )}
                <p className="f-caption">
                  {v.compare
                    ? 'Price returns use the first shared observation. '
                    : ''}
                  Quotes show the provider’s reported time and may be delayed.
                  The newest chart bar can change until its session closes.
                </p>
                {detail.data && (
                  <>
                    <RiskPanel base={detail.data} />
                    <Strategy base={detail.data} />
                    {q?.kind === 'EQUITY' && (
                      <Valuation key={q.symbol} quote={q} />
                    )}
                  </>
                )}
                <Discussion key={v.symbol} symbol={v.symbol} />
              </section>
              {q && (
                <CompanyPanel
                  key={q.symbol}
                  q={q}
                  state={info}
                  period={period}
                  setPeriod={setPeriod}
                />
              )}
              <Heatmap onPick={pick} />
            </div>
            <aside className="f-stack">
              <FinanceResearch
                key={'research-' + v.symbol}
                symbol={v.symbol}
                base={detail.data}
                peer={other.data}
                waiting={!!v.compare && !other.data}
                company={info.data}
              />
              <Movers onPick={pick} />
              {q && (
                <AlertPanel key={'alert-' + q.symbol} library={lib} quote={q} />
              )}
            </aside>
          </div>
        </>
      )}
      {(v.tab === 'Watchlists' || v.tab === 'Portfolio') && (
        <Collections
          key={v.tab}
          kind={v.tab === 'Watchlists' ? 'watch' : 'portfolio'}
          lib={lib}
          onPick={pick}
        />
      )}
      {v.tab === 'Screener' && <Screener onPick={pick} />}
      {v.tab === 'Earnings' && <EarningsPanel onPick={pick} />}
      {v.tab === 'News' && (
        <div className="f-stack">
          <div className="f-pills f-news-switch" aria-label="News views">
            <button
              aria-pressed={v.newsView === 'reporting'}
              onClick={() => move({ newsView: 'reporting' })}
            >
              News reporting
            </button>
            <button
              aria-pressed={v.newsView === 'official'}
              onClick={() => move({ newsView: 'official' })}
            >
              Official releases
            </button>
          </div>
          {v.newsView === 'official' ? (
            <OfficialWire />
          ) : (
            <NewsPanel
              symbol={v.symbol}
              query={v.topic}
              edition={v.edition}
              change={(topic, edition) => move({ topic, edition })}
            />
          )}
        </div>
      )}
      {v.tab === 'Sectors' && (
        <Sectors
          market={v.region === 'India' ? 'India' : 'US'}
          period={
            ['1M', '3M', '1Y'].includes(v.range)
              ? (v.range as SectorRange)
              : '1M'
          }
          choose={(region, range) => move({ region, range })}
          open={(symbol, compare) =>
            move({
              symbol,
              compare,
              tab: 'Markets',
              range: ['1M', '3M', '1Y'].includes(v.range) ? v.range : '1M',
            })
          }
        />
      )}
      {v.tab === 'Economy' && (
        <div className="f-stack">
          <EconomyDesk
            country={v.country}
            other={v.peerCountry}
            choose={(country, peerCountry) => move({ country, peerCountry })}
          />
          <OvernightDesk />
        </div>
      )}
      {v.tab === 'Resources' && <ResourceDesk />}
      {v.tab === 'Forecasts' && <Forecasts />}
    </div>
  );
}
