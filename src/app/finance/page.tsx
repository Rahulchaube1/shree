'use client';

import { accountStorage } from '@/lib/account/browser';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  LineChart,
  Search,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Bell,
  Plus,
  Trash2,
  Sparkles,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';
import {
  createChart,
  ColorType,
  LineStyle,
  BaselineSeries,
} from 'lightweight-charts';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface QuoteItem {
  symbol: string;
  shortName: string;
  exchange?: string;
  currency?: string;
  marketState?: string;
  price: number;
  change: number;
  changePercent: number;
  previousClose?: number;
  open?: number;
  dayHigh?: number;
  dayLow?: number;
  volume?: number;
  marketCap?: number;
  fiftyTwoWeekLow?: number;
  fiftyTwoWeekHigh?: number;
  trailingPE?: number;
  forwardPE?: number;
  dividendYield?: number;
  eps?: number;
}

interface ChartSeries {
  timestamps: number[];
  prices: number[];
}

interface FinanceNewsItem {
  title: string;
  url: string;
  content?: string;
  source?: string;
  publishedDate?: string;
}

interface SymbolDetail {
  quote: QuoteItem;
  news?: FinanceNewsItem[];
  chartData: Record<'1D' | '5D' | '1M' | '3M' | '1Y', ChartSeries | null>;
}

interface PriceAlert {
  symbol: string;
  target: number;
  direction: 'above' | 'below';
}

const fmtPrice = (v?: number) =>
  v === undefined || v === null
    ? '—'
    : v.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

const fmtCap = (v?: number) => {
  if (!v) return '—';
  if (v >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  return `$${v.toLocaleString()}`;
};

const INDEX_LABELS: Record<string, string> = {
  '^GSPC': 'S&P 500',
  '^IXIC': 'NASDAQ',
  '^DJI': 'DOW JONES',
  'BTC-USD': 'Bitcoin',
};

const FinancePage = () => {
  const [indices, setIndices] = useState<QuoteItem[]>([]);
  const [heatmap, setHeatmap] = useState<QuoteItem[]>([]);
  const [watchlistSymbols, setWatchlistSymbols] = useState<string[]>([
    'NVDA',
    'AAPL',
    'MSFT',
    'BTC-USD',
  ]);
  const [watchlistQuotes, setWatchlistQuotes] = useState<QuoteItem[]>([]);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [alertTargetInput, setAlertTargetInput] = useState('');

  const [selectedSymbol, setSelectedSymbol] = useState('NVDA');
  const [searchInput, setSearchInput] = useState('');
  const [detail, setDetail] = useState<SymbolDetail | null>(null);
  const [timeframe, setTimeframe] = useState<'1D' | '5D' | '1M' | '3M' | '1Y'>(
    '1M',
  );
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [updatedAt, setUpdatedAt] = useState('');
  const [isDark, setIsDark] = useState(true);

  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = 'Finance — Qknow';
    try {
      const savedWl = accountStorage.getItem('qknow_finance_watchlist');
      if (savedWl) setWatchlistSymbols(JSON.parse(savedWl));
      const savedAlerts = accountStorage.getItem('qknow_finance_alerts');
      if (savedAlerts) setAlerts(JSON.parse(savedAlerts));
    } catch {
      // ignore
    }

    const checkDark = () =>
      setIsDark(document.documentElement.classList.contains('dark'));
    checkDark();
    const obs = new MutationObserver(checkDark);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => obs.disconnect();
  }, []);

  const loadOverview = useCallback(async (wl: string[]) => {
    try {
      setLoadingOverview(true);
      const res = await fetch(
        `/api/finance?watchlist=${encodeURIComponent(wl.join(','))}`,
      );
      if (!res.ok) throw new Error('Overview fetch failed');
      const data = await res.json();
      setIndices(data.indices || []);
      setHeatmap(data.heatmap || []);
      setWatchlistQuotes(data.watchlist || []);
      setUpdatedAt(data.updatedAt || new Date().toISOString());
    } catch {
      toast.error('Unable to refresh live market quotes');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const loadSymbol = useCallback(async (sym: string) => {
    try {
      setLoadingDetail(true);
      const res = await fetch(
        `/api/finance?symbol=${encodeURIComponent(sym.toUpperCase())}`,
      );
      if (!res.ok) {
        toast.error(`Ticker "${sym.toUpperCase()}" not found`);
        return;
      }
      const data: SymbolDetail = await res.json();
      setDetail(data);
      setSelectedSymbol(data.quote.symbol);
    } catch {
      toast.error('Failed to load ticker chart');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(watchlistSymbols);
  }, [watchlistSymbols, loadOverview]);

  useEffect(() => {
    loadSymbol('NVDA');
  }, [loadSymbol]);

  // Render Lightweight Charts BaselineSeries
  useEffect(() => {
    const container = chartRef.current;
    const series = detail?.chartData?.[timeframe];
    if (!container || !series || series.timestamps.length === 0) return;

    const firstPrice = series.prices[0];
    const lastPrice = series.prices[series.prices.length - 1];
    const isUp = lastPrice >= firstPrice;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: 290,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: isDark ? '#b4b4b4' : '#64645F',
      },
      grid: {
        vertLines: {
          color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
        },
        horzLines: {
          color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? '#424242' : '#dedede',
      },
      timeScale: {
        borderColor: isDark ? '#424242' : '#dedede',
        timeVisible: timeframe === '1D' || timeframe === '5D',
      },
    });

    const baselineSeries = chart.addSeries(BaselineSeries, {
      baseValue: { type: 'price', price: firstPrice },
      topLineColor: isUp ? '#10B981' : '#e8e8e8',
      topFillColor1: isUp
        ? 'rgba(16, 185, 129, 0.25)'
        : 'rgba(238, 168, 128, 0.22)',
      topFillColor2: 'rgba(16, 185, 129, 0.0)',
      bottomLineColor: '#EF4444',
      bottomFillColor1: 'rgba(239, 68, 68, 0.0)',
      bottomFillColor2: 'rgba(239, 68, 68, 0.24)',
      lineWidth: 2,
      priceLineStyle: LineStyle.Dashed,
    });

    // Deduplicate ascending unix seconds required by lightweight-charts
    const mapBySec = new Map<number, number>();
    series.timestamps.forEach((ts, idx) => {
      const sec = Math.floor(ts / 1000);
      if (series.prices[idx] != null) {
        mapBySec.set(sec, series.prices[idx]);
      }
    });
    const points = Array.from(mapBySec.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([time, value]) => ({ time: time as any, value }));

    baselineSeries.setData(points);
    chart.timeScale().fitContent();

    const handleResize = () => {
      if (container) chart.applyOptions({ width: container.clientWidth });
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [detail, timeframe, isDark]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    loadSymbol(searchInput.trim().toUpperCase());
    setSearchInput('');
  };

  const toggleWatchlist = (sym: string) => {
    setWatchlistSymbols((prev) => {
      const exists = prev.includes(sym);
      const next = exists ? prev.filter((x) => x !== sym) : [sym, ...prev];
      accountStorage.setItem('qknow_finance_watchlist', JSON.stringify(next));
      toast.success(
        exists ? `Removed ${sym} from watchlist` : `Added ${sym} to watchlist`,
      );
      return next;
    });
  };

  const addAlert = () => {
    const val = parseFloat(alertTargetInput);
    if (!detail?.quote || isNaN(val) || val <= 0) {
      toast.error('Enter a valid target price');
      return;
    }
    const direction: 'above' | 'below' =
      val >= detail.quote.price ? 'above' : 'below';
    const next = [
      { symbol: detail.quote.symbol, target: val, direction },
      ...alerts.filter((a) => a.symbol !== detail.quote.symbol),
    ];
    setAlerts(next);
    accountStorage.setItem('qknow_finance_alerts', JSON.stringify(next));
    setAlertTargetInput('');
    toast.success(
      `Alert set for ${detail.quote.symbol} ${direction} $${fmtPrice(val)}`,
    );
  };

  const removeAlert = (sym: string) => {
    const next = alerts.filter((a) => a.symbol !== sym);
    setAlerts(next);
    accountStorage.setItem('qknow_finance_alerts', JSON.stringify(next));
  };

  const activeQuote = detail?.quote;
  const isWatched = activeQuote
    ? watchlistSymbols.includes(activeQuote.symbol)
    : false;

  return (
    <div className="min-h-screen pb-24 lg:pb-14">
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 pt-6 pb-4 bg-light-primary/95 dark:bg-dark-primary/95 backdrop-blur-md border-b border-light-200 dark:border-dark-200">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pplx-teal/12 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan flex items-center justify-center">
              <LineChart size={20} />
            </div>
            <div>
              <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-pplx-ink dark:text-pplx-offwhite leading-tight">
                Qknow Finance
              </h1>
              <p className="text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                Real-time global equities, crypto telemetry, market heatmap
                &amp; AI fundamental research
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-pplx-muted-light dark:text-pplx-muted-dark"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search ticker (e.g. AAPL, TSLA)..."
                className="pl-9 pr-3 py-2 w-56 sm:w-64 rounded-xl bg-white dark:bg-[#303030] border border-light-200 dark:border-dark-200 text-[13px] text-pplx-ink dark:text-pplx-offwhite placeholder:text-pplx-muted-light/70 focus:outline-none focus:border-pplx-teal dark:focus:border-pplx-cyan"
              />
            </form>
            <button
              type="button"
              onClick={() => {
                loadOverview(watchlistSymbols);
                loadSymbol(selectedSymbol);
              }}
              title="Refresh live quotes"
              className="p-2 rounded-xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-teal dark:hover:text-pplx-cyan transition-colors"
            >
              <RefreshCw
                size={16}
                className={loadingOverview ? 'animate-spin' : ''}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Live Global Indices Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
        {indices.length === 0 && loadingOverview
          ? [1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-24 rounded-2xl bg-light-secondary dark:bg-[#303030] animate-pulse"
              />
            ))
          : indices.map((idx) => {
              const up = idx.changePercent >= 0;
              return (
                <button
                  key={idx.symbol}
                  type="button"
                  onClick={() => loadSymbol(idx.symbol)}
                  className="text-left rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] hover:border-pplx-teal/50 dark:hover:border-pplx-cyan/50 p-4 transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-pplx-muted-light dark:text-pplx-muted-dark">
                      {INDEX_LABELS[idx.symbol] || idx.shortName}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums',
                        up
                          ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
                      )}
                    >
                      {up ? (
                        <TrendingUp size={11} />
                      ) : (
                        <TrendingDown size={11} />
                      )}
                      {up ? '+' : ''}
                      {idx.changePercent.toFixed(2)}%
                    </span>
                  </div>
                  <p className="text-[20px] font-semibold text-pplx-ink dark:text-pplx-offwhite mt-2 tabular-nums">
                    {fmtPrice(idx.price)}
                  </p>
                  <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark mt-0.5 tabular-nums">
                    {up ? '+' : ''}
                    {fmtPrice(idx.change)} today
                  </p>
                </button>
              );
            })}
      </div>

      {/* Main Grid: Deep-Dive Chart + Watchlist/Alerts Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Interactive Chart & Fundamentals Card */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-5">
            {activeQuote ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-light-200/70 dark:border-dark-200/70">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-[22px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                        {activeQuote.shortName}
                      </h2>
                      <span className="px-2 py-0.5 rounded-md bg-light-secondary dark:bg-[#383838] text-[12px] font-mono font-semibold text-pplx-ink dark:text-pplx-offwhite">
                        {activeQuote.symbol}
                      </span>
                      {activeQuote.exchange && (
                        <span className="text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                          {activeQuote.exchange}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-3 mt-1.5">
                      <span className="text-[30px] font-semibold tracking-tight text-pplx-ink dark:text-pplx-offwhite tabular-nums">
                        ${fmtPrice(activeQuote.price)}
                      </span>
                      <span
                        className={cn(
                          'text-[14px] font-semibold tabular-nums',
                          activeQuote.changePercent >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400',
                        )}
                      >
                        {activeQuote.change >= 0 ? '+' : ''}
                        {fmtPrice(activeQuote.change)} (
                        {activeQuote.changePercent >= 0 ? '+' : ''}
                        {activeQuote.changePercent.toFixed(2)}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleWatchlist(activeQuote.symbol)}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium border transition-colors',
                        isWatched
                          ? 'bg-pplx-teal/12 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan border-pplx-teal/35'
                          : 'bg-light-secondary dark:bg-[#383838] text-pplx-ink dark:text-pplx-offwhite border-light-200 dark:border-[#424242]',
                      )}
                    >
                      {isWatched ? (
                        <CheckCircle2 size={13.5} />
                      ) : (
                        <Plus size={13.5} />
                      )}
                      <span>{isWatched ? 'Watching' : 'Watchlist'}</span>
                    </button>

                    <Link
                      href={`/?q=${encodeURIComponent(
                        `${activeQuote.symbol} (${activeQuote.shortName}) stock earnings, valuation, bull and bear thesis analysis`,
                      )}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover dark:hover:bg-pplx-cyan-hover text-[12.5px] font-medium transition-colors"
                    >
                      <Sparkles size={13.5} />
                      <span>Ask Qknow AI Analysis</span>
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>
                </div>

                {/* Timeframe Switcher */}
                <div className="flex items-center justify-between mt-4 mb-2">
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-light-secondary dark:bg-[#212121] border border-light-200 dark:border-[#383838]">
                    {(['1D', '5D', '1M', '3M', '1Y'] as const).map((tf) => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => setTimeframe(tf)}
                        className={cn(
                          'px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors',
                          timeframe === tf
                            ? 'bg-white dark:bg-[#383838] text-pplx-teal dark:text-pplx-cyan shadow-sm'
                            : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                        )}
                      >
                        {tf}
                      </button>
                    ))}
                  </div>
                  {updatedAt && (
                    <span className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
                      Live Yahoo Finance Feed
                    </span>
                  )}
                </div>

                {/* Chart Mount */}
                <div className="relative w-full min-h-[290px]">
                  {loadingDetail && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-[#303030]/50 z-10 rounded-xl">
                      <RefreshCw
                        size={20}
                        className="animate-spin text-pplx-teal dark:text-pplx-cyan"
                      />
                    </div>
                  )}
                  <div ref={chartRef} className="w-full h-[290px]" />
                </div>

                {/* Fundamentals Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-light-200/70 dark:border-dark-200/70">
                  {[
                    { label: 'Market Cap', value: fmtCap(activeQuote.marketCap) },
                    {
                      label: 'P/E Ratio (TTM)',
                      value: activeQuote.trailingPE
                        ? activeQuote.trailingPE.toFixed(2)
                        : '—',
                    },
                    {
                      label: '52W High',
                      value: activeQuote.fiftyTwoWeekHigh
                        ? `$${fmtPrice(activeQuote.fiftyTwoWeekHigh)}`
                        : '—',
                    },
                    {
                      label: '52W Low',
                      value: activeQuote.fiftyTwoWeekLow
                        ? `$${fmtPrice(activeQuote.fiftyTwoWeekLow)}`
                        : '—',
                    },
                    {
                      label: 'Day Range',
                      value:
                        activeQuote.dayLow && activeQuote.dayHigh
                          ? `$${fmtPrice(activeQuote.dayLow)} - $${fmtPrice(activeQuote.dayHigh)}`
                          : '—',
                    },
                    {
                      label: 'Open',
                      value: activeQuote.open
                        ? `$${fmtPrice(activeQuote.open)}`
                        : '—',
                    },
                    {
                      label: 'EPS (TTM)',
                      value: activeQuote.eps
                        ? `$${activeQuote.eps.toFixed(2)}`
                        : '—',
                    },
                    {
                      label: 'Volume',
                      value: activeQuote.volume
                        ? `${(activeQuote.volume / 1e6).toFixed(2)}M`
                        : '—',
                    },
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="rounded-xl bg-light-secondary/60 dark:bg-[#212121] border border-light-200/70 dark:border-dark-200/70 p-2.5"
                    >
                      <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
                        {m.label}
                      </p>
                      <p className="text-[13.5px] font-semibold text-pplx-ink dark:text-pplx-offwhite mt-0.5 tabular-nums truncate">
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-[360px] flex items-center justify-center text-pplx-muted-light dark:text-pplx-muted-dark">
                Loading live ticker telemetry...
              </div>
            )}
          </div>

          {/* Live Market Heatmap */}
          <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-5">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-[15.5px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                Live Market Heatmap
              </h3>
              <span className="text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                Click any tile to inspect interactive chart
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {heatmap.map((tile) => {
                const pct = tile.changePercent;
                const up = pct >= 0;
                const intensity = Math.min(Math.abs(pct) / 4, 1);
                const bg = up
                  ? `rgba(16, 185, 129, ${0.12 + intensity * 0.24})`
                  : `rgba(239, 68, 68, ${0.12 + intensity * 0.24})`;
                const border = up
                  ? 'border-emerald-500/30 hover:border-emerald-400'
                  : 'border-rose-500/30 hover:border-rose-400';

                return (
                  <button
                    key={tile.symbol}
                    type="button"
                    onClick={() => loadSymbol(tile.symbol)}
                    style={{ backgroundColor: bg }}
                    className={cn(
                      'rounded-xl border p-3 text-left transition-all',
                      border,
                      selectedSymbol === tile.symbol
                        ? 'ring-2 ring-pplx-teal dark:ring-pplx-cyan'
                        : '',
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[13px] font-bold text-pplx-ink dark:text-pplx-offwhite">
                        {tile.symbol}
                      </span>
                      <span
                        className={cn(
                          'text-[11.5px] font-semibold tabular-nums',
                          up
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300',
                        )}
                      >
                        {up ? '+' : ''}
                        {pct.toFixed(2)}%
                      </span>
                    </div>
                    <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark truncate mt-0.5">
                      {tile.shortName}
                    </p>
                    <p className="text-[13px] font-semibold text-pplx-ink dark:text-pplx-offwhite mt-1.5 tabular-nums">
                      ${fmtPrice(tile.price)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Watchlist & Price Alerts */}
        <div className="lg:col-span-4 space-y-5">
          {/* Personal Watchlist */}
          <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-4">
            <h3 className="text-[15px] font-semibold text-pplx-ink dark:text-pplx-offwhite mb-3">
              Personal Watchlist ({watchlistSymbols.length})
            </h3>
            <div className="space-y-2">
              {watchlistQuotes.map((q) => {
                const up = q.changePercent >= 0;
                return (
                  <div
                    key={q.symbol}
                    onClick={() => loadSymbol(q.symbol)}
                    className={cn(
                      'cursor-pointer flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors',
                      selectedSymbol === q.symbol
                        ? 'bg-pplx-teal/8 dark:bg-pplx-cyan/12 border-pplx-teal/40'
                        : 'bg-light-secondary/50 dark:bg-[#212121] border-light-200/70 dark:border-dark-200 hover:border-pplx-teal/40',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                        {q.symbol}
                      </p>
                      <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark truncate max-w-[130px]">
                        {q.shortName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right tabular-nums">
                        <p className="text-[13px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                          ${fmtPrice(q.price)}
                        </p>
                        <p
                          className={cn(
                            'text-[11px] font-medium',
                            up
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400',
                          )}
                        >
                          {up ? '+' : ''}
                          {q.changePercent.toFixed(2)}%
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWatchlist(q.symbol);
                        }}
                        className="p-1 text-pplx-muted-light hover:text-rose-500 transition-colors"
                        title="Remove from watchlist"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Target Price Alerts */}
          <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Bell size={16} className="text-pplx-teal dark:text-pplx-cyan" />
              <h3 className="text-[15px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                Price Alerts
              </h3>
            </div>

            {activeQuote && (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="any"
                  value={alertTargetInput}
                  onChange={(e) => setAlertTargetInput(e.target.value)}
                  placeholder={`Target for ${activeQuote.symbol}...`}
                  className="flex-1 min-w-0 rounded-lg bg-light-secondary/60 dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3 py-1.5 text-[13px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
                />
                <button
                  type="button"
                  onClick={addAlert}
                  className="px-3 py-1.5 rounded-lg bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] text-[12.5px] font-medium shrink-0"
                >
                  Set Alert
                </button>
              </div>
            )}

            {alerts.length === 0 ? (
              <p className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark">
                Set target price alerts for any active ticker to monitor
                breakouts in real time.
              </p>
            ) : (
              <div className="space-y-2">
                {alerts.map((al) => {
                  const live =
                    [...watchlistQuotes, ...heatmap, ...indices].find(
                      (q) => q.symbol === al.symbol,
                    ) || (activeQuote?.symbol === al.symbol ? activeQuote : null);
                  const triggered =
                    live &&
                    ((al.direction === 'above' && live.price >= al.target) ||
                      (al.direction === 'below' && live.price <= al.target));

                  return (
                    <div
                      key={al.symbol}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-light-secondary/50 dark:bg-[#212121] border border-light-200/70 dark:border-dark-200"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                            {al.symbol}
                          </span>
                          {triggered && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                              Triggered
                            </span>
                          )}
                        </div>
                        <p className="text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                          Alert {al.direction} ${fmtPrice(al.target)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAlert(al.symbol)}
                        className="p-1 text-pplx-muted-light hover:text-rose-500"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Ticker Financial News */}
          {detail?.news && detail.news.length > 0 && (
            <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                  {activeQuote?.symbol} Live News
                </h3>
                <span className="text-[11px] text-pplx-teal dark:text-pplx-cyan font-medium">
                  Real-time
                </span>
              </div>
              <div className="space-y-2.5">
                {detail.news.slice(0, 4).map((item, idx) => (
                  <a
                    key={idx}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block p-2.5 rounded-xl bg-light-secondary/50 dark:bg-[#212121] border border-light-200/70 dark:border-dark-200 hover:border-pplx-teal/50 transition-colors"
                  >
                    <p className="text-[12.5px] font-medium text-pplx-ink dark:text-pplx-offwhite group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan line-clamp-2 leading-snug">
                      {item.title}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1.5 text-[10.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                      <span className="truncate">{item.source || 'Market News'}</span>
                      <ArrowUpRight size={11} className="shrink-0 opacity-60 group-hover:opacity-100" />
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FinancePage;
