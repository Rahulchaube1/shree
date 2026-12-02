export const editions = {
  US: ['United States', 'en-US', 'en'],
  IN: ['India', 'en-IN', 'en'],
  GB: ['United Kingdom', 'en-GB', 'en'],
  AR: ['Argentina', 'es-419', 'es-419'],
  AU: ['Australia', 'en-AU', 'en'],
  BR: ['Brazil', 'pt-BR', 'pt-419'],
  CA: ['Canada', 'en-CA', 'en'],
  CL: ['Chile', 'es-419', 'es-419'],
  CO: ['Colombia', 'es-419', 'es-419'],
  EG: ['Egypt', 'ar', 'ar'],
  FR: ['France', 'fr', 'fr'],
  DE: ['Germany', 'de', 'de'],
  HK: ['Hong Kong', 'zh-HK', 'zh-Hant'],
  ID: ['Indonesia', 'id', 'id'],
  IT: ['Italy', 'it', 'it'],
  JP: ['Japan', 'ja', 'ja'],
  KE: ['Kenya', 'en-KE', 'en'],
  MX: ['Mexico', 'es-419', 'es-419'],
  NZ: ['New Zealand', 'en-NZ', 'en'],
  NG: ['Nigeria', 'en-NG', 'en'],
  SA: ['Saudi Arabia', 'ar', 'ar'],
  SG: ['Singapore', 'en-SG', 'en'],
  ZA: ['South Africa', 'en-ZA', 'en'],
  KR: ['South Korea', 'ko', 'ko'],
  ES: ['Spain', 'es', 'es'],
  TW: ['Taiwan', 'zh-TW', 'zh-Hant'],
  AE: ['United Arab Emirates', 'ar', 'ar'],
} as const;
export type Edition = keyof typeof editions;
export function workstationSymbol(
  symbol: string,
  exchange: string,
  kind: string,
) {
  const indices: Record<string, string> = {
    '^GSPC': 'SP:SPX',
    '^IXIC': 'NASDAQ:IXIC',
    '^DJI': 'TVC:DJI',
    '^NSEI': 'NSE:NIFTY',
    '^AXJO': 'ASX:XJO',
    '^BVSP': 'BMFBOVESPA:IBOV',
    '^FTSE': 'TVC:UKX',
    '^N225': 'TVC:NI225',
  };
  if (indices[symbol]) return indices[symbol];
  if (kind === 'CURRENCY' && /^[A-Z]{3}(?:[A-Z]{3})?=X$/.test(symbol)) {
    const p = symbol.slice(0, -2);
    return 'FX:' + (p.length === 3 ? 'USD' : '') + p;
  }
  if (!['EQUITY', 'ETF'].includes(kind)) return null;
  const suffix: Record<string, string> = {
    NS: 'NSE',
    DE: 'XETR',
    PA: 'EURONEXT',
    TO: 'TSX',
    AX: 'ASX',
    L: 'LSE',
    T: 'TSE',
    HK: 'HKEX',
    SA: 'BMFBOVESPA',
    NZ: 'NZX',
  };
  const m = symbol.match(/^([A-Z0-9-]+)\.([A-Z]+)$/);
  if (m && suffix[m[2]])
    return (
      suffix[m[2]] +
      ':' +
      (m[2] === 'HK' ? m[1].replace(/^0+(?=\d)/, '') : m[1])
    );
  const e = /nasdaq/i.test(exchange)
    ? 'NASDAQ'
    : /^NYSE$|^NYQ$/i.test(exchange)
      ? 'NYSE'
      : null;
  return e && /^[A-Z][A-Z0-9-]{0,10}$/.test(symbol)
    ? e + ':' + symbol.replace('-', '.')
    : null;
}
export type RatesDay = { date: string; rates: Record<string, number> };
export type FxBook = {
  checkedAt: string;
  days: RatesDay[];
  asOf: string;
  provider: string;
  source: string;
};
export function conversion(day: RatesDay, base: string, quote: string) {
  const a = day.rates[base],
    b = day.rates[quote];
  return a > 0 && b > 0 ? b / a : null;
}
export type Coin = {
  id: string;
  symbol: string;
  name: string;
  logo: string | null;
  rank: number | null;
  price: number | null;
  change: number | null;
  cap: number | null;
  volume: number | null;
  asOf: string | null;
};
export type OptionSide = {
  bid: number | null;
  ask: number | null;
  volume: number | null;
  oi: number | null;
  last: number | null;
};
export type ChainRow = {
  expiry: string;
  strike: number;
  call: OptionSide;
  put: OptionSide;
};
export type OptionChain = {
  symbol: string;
  lastTrade: string | null;
  source: string;
  rows: ChainRow[];
  total: number;
  offset: number;
};
export type Disclosure = {
  id: string;
  name: string;
  filed: string;
  period: string | null;
  url: string;
};
export function payoff(
  side: 'call' | 'put',
  terminal: number,
  strike: number,
  premium: number,
  units: number,
) {
  return (
    (Math.max(0, side === 'call' ? terminal - strike : strike - terminal) -
      premium) *
    units
  );
}
