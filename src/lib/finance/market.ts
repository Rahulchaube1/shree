import type { Receipt } from './insights';
export const ranges = {
  '1D': ['1d', '5m'],
  '5D': ['5d', '15m'],
  '1M': ['1mo', '1d'],
  '3M': ['3mo', '1d'],
  '6M': ['6mo', '1d'],
  YTD: ['ytd', '1d'],
  '1Y': ['1y', '1d'],
  '5Y': ['5y', '1wk'],
  MAX: ['max', '1mo'],
} as const;
export type Range = keyof typeof ranges;
export const regions = {
  US: ['^GSPC', '^IXIC', '^DJI', '^RUT'],
  India: ['^NSEI', '^BSESN', '^NSEBANK', 'INR=X'],
  Europe: ['^FTSE', '^GDAXI', '^FCHI', '^STOXX50E'],
  Asia: ['^N225', '^HSI', '000001.SS', '^KS11'],
  Canada: ['^GSPTSE', 'TX60.TS', 'CAD=X'],
  'Latin America': ['^BVSP', '^MXX', '^MERV', 'MXIPSAPC.SN'],
  Africa: ['^J203.JO', '^CASE30', 'ZAR=X', 'KES=X'],
  'Middle East': ['^TASI.SR', '^TA125.TA', 'DFMGI.AE', 'ILS=X'],
  Oceania: ['^AXJO', '^NZ50', 'AUDUSD=X', 'NZDUSD=X'],
  'South & Southeast Asia': ['^JKSE', '^KLSE', '^STI', '^SET.BK'],
  Bonds: ['^IRX', '^FVX', '^TNX', '^TYX'],
  Currencies: ['EURUSD=X', 'GBPUSD=X', 'JPY=X', 'INR=X'],
  Crypto: ['BTC-USD', 'ETH-USD', 'SOL-USD', 'XRP-USD'],
  Commodities: ['GC=F', 'SI=F', 'CL=F', 'NG=F'],
} as const;
export type Region = keyof typeof regions;
export const isTicker = (s: string) => /^[A-Z0-9^][A-Z0-9.^=\-]{0,23}$/.test(s);
export function pct(last: number, base: number) {
  return Number.isFinite(base) && base !== 0
    ? ((last - base) / Math.abs(base)) * 100
    : null;
}
export type Bar = {
  time: number;
  day: string;
  close: number;
  open: number | null;
  high: number | null;
  low: number | null;
  volume: number | null;
};
export type Quote = {
  logo?: string;
  symbol: string;
  name: string;
  price: number;
  currency: string;
  exchange: string;
  zone: string;
  asOf: string;
  kind: string;
  change: number | null;
  percent: number | null;
  previous: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  yearHigh: number | null;
  yearLow: number | null;
  volume: number | null;
  session: string;
  source: string;
  spark: number[];
};
export type Instrument = { quote: Quote; bars: Bar[]; range: Range };
export type Match = {
  logo?: string;
  symbol: string;
  name: string;
  exchange: string;
  kind: string;
};
export type Headline = {
  title: string;
  url: string;
  publisher: string;
  date: string | null;
};
export type Screen = 'day_gainers' | 'day_losers' | 'most_actives';
export const screens: Record<Screen, string> = {
  day_gainers: 'Gainers',
  day_losers: 'Losers',
  most_actives: 'Most active',
};
export type Mover = {
  symbol: string;
  name: string;
  price: number;
  currency: string;
  percent: number | null;
  volume: number | null;
  asOf: string | null;
};
export type Earnings = {
  symbol: string;
  name: string;
  when: string;
  quarter: string;
  estimate: string;
  lastEPS: string;
  estimates: string;
  reported: string;
};
export type Filing = {
  date: string;
  form: string;
  title: string;
  url: string;
  receipt?: Receipt;
};
export type Statement = {
  name: string;
  periods: string[];
  rows: { label: string; values: string[] }[];
};
export type EPSReport = {
  quarter: string;
  date: string;
  actual: string;
  estimate: string;
  surprise: string;
};
export type Company = {
  reports: EPSReport[];
  news: Headline[];
  filings: Filing[];
  statements: Statement[];
  stats: { label: string; value: string }[];
  filingURL: string | null;
  financialURL: string | null;
  statementUnits: string;
  earningsNote: string;
  coverage: string[];
};
export type Forecast = {
  question: string;
  url: string;
  outcomes: { name: string; probability: number }[];
  volume: number | null;
  updated: string | null;
  end: string | null;
};
export type FinanceRecord =
  | {
      kind: 'list';
      list: string;
      name: string;
      category: 'watch' | 'portfolio';
    }
  | { kind: 'watch'; list: string; symbol: string }
  | {
      kind: 'holding';
      list: string;
      symbol: string;
      units: number;
      cost: number;
      currency: string;
    }
  | {
      kind: 'alert';
      symbol: string;
      target: number;
      direction: 'above' | 'below';
    }
  | { kind: 'initialized' };
export const known = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;
export function barsFrom(chart: any, interval: string): Bar[] {
  const series = chart.indicators?.quote?.[0] || {},
    dates = chart.timestamp || [];
  let calendar: Intl.DateTimeFormat;
  try {
    calendar = new Intl.DateTimeFormat('en-CA', {
      timeZone: chart.meta?.exchangeTimezoneName || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    calendar = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  }
  const rows = new Map<string | number, Bar>();
  for (let i = 0; i < dates.length; i++) {
    const time = known(dates[i]),
      close = known(series.close?.[i]);
    if (time === null || close === null) continue;
    const day = calendar.format(new Date(time * 1000));
    const key =
      interval === '1mo'
        ? day.slice(0, 7)
        : interval === '1d' || interval === '1wk'
          ? day
          : time;
    if (!rows.has(key))
      rows.set(key, {
        time,
        day,
        close,
        open: known(series.open?.[i]),
        high: known(series.high?.[i]),
        low: known(series.low?.[i]),
        volume: known(series.volume?.[i]),
      });
  }
  return [...rows.values()].sort((a, b) => a.time - b.time);
}
export function compared(a: Bar[], b: Bar[], range: Range) {
  const key = (r: Bar) =>
    range === '1D' || range === '5D'
      ? r.time
      : range === 'MAX'
        ? r.day.slice(0, 7)
        : r.day;
  const other = new Map(b.map((r) => [key(r), r]));
  const shared = a.flatMap((r) => {
    const peer = other.get(key(r));
    return peer ? [{ r, peer }] : [];
  });
  if (!shared.length || !shared[0].r.close || !shared[0].peer.close) return [];
  return shared.map(({ r, peer }) => ({
    time: r.time,
    day: r.day,
    base: pct(r.close, shared[0].r.close)!,
    peer: pct(peer.close, shared[0].peer.close)!,
  }));
}
export function studies(bars: Bar[], window = 20) {
  return bars.flatMap((b, i) => {
    if (i < window - 1) return [];
    const values = bars.slice(i - window + 1, i + 1).map((p) => p.close),
      mean = values.reduce((a, n) => a + n, 0) / window;
    const band =
      2 * Math.sqrt(values.reduce((a, n) => a + (n - mean) ** 2, 0) / window);
    return [{ time: b.time, mean, upper: mean + band, lower: mean - band }];
  });
}
export const price = (
  v: number | null | undefined,
  currency = '',
  compact = false,
) => {
  if (v == null || !Number.isFinite(v)) return '—';
  const n = v.toLocaleString(undefined, {
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 2 : Math.abs(v) < 1 ? 6 : 2,
  });
  return currency ? n + ' ' + currency : n;
};
export const signed = (v: number | null | undefined) =>
  v == null ? '—' : (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
export function isoTime(v: unknown) {
  return typeof v === 'number' && v > 0 && v < 9e12
    ? new Date(v * 1000).toISOString()
    : null;
}
export function sourceUrl(s: unknown) {
  try {
    const u = new URL(String(s));
    return u.protocol === 'https:' && !u.username && !u.password
      ? u.href
      : null;
  } catch {
    return null;
  }
}
export function valueHoldings(
  holdings: Extract<FinanceRecord, { kind: 'holding' }>[],
  quotes: Quote[],
) {
  const totals = new Map<
    string,
    { cost: number; value: number; missing: number; priced: number }
  >();
  for (const h of holdings) {
    const t = totals.get(h.currency) || {
      cost: 0,
      value: 0,
      missing: 0,
      priced: 0,
    };
    const q = quotes.find(
      (q) => q.symbol === h.symbol && q.currency === h.currency,
    );
    if (q) {
      t.cost += h.cost * h.units;
      t.value += q.price * h.units;
      t.priced++;
    } else t.missing++;
    totals.set(h.currency, t);
  }
  return [...totals.entries()];
}
