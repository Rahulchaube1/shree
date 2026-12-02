import 'server-only';
import { editions, type Edition } from './world';
import {
  barsFrom,
  isoTime,
  isTicker,
  known,
  pct,
  price,
  ranges,
  sourceUrl,
  type Instrument,
  type Quote,
  type Range,
  type Match,
  type Headline,
  type Screen,
  type Mover,
} from './market';

export class MarketError extends Error {
  constructor(
    message: string,
    public status = 503,
  ) {
    super(message);
  }
}
type Cached = { expires: number; value: Promise<unknown> };
const memo = new Map<string, Cached>();
export function cached<T>(
  key: string,
  ttl: number,
  load: () => Promise<T>,
): Promise<T> {
  const old = memo.get(key);
  if (old && old.expires > Date.now()) return old.value as Promise<T>;
  if (memo.size >= 650) memo.delete(memo.keys().next().value!);
  const value = load().catch((err) => {
    if (memo.get(key)?.value === value) memo.delete(key);
    throw err;
  });
  memo.set(key, { expires: Date.now() + ttl, value });
  return value;
}
export async function getJSON(url: string, timeout = 6500) {
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(timeout),
    headers: {
      'User-Agent':
        'Qknow Finance (market research; https://qknow.everestqai.com)',
      Accept: 'application/json, */*',
    },
  });
  if (!response.ok)
    throw new MarketError(
      'The data provider is temporarily unavailable.',
      response.status === 404 ? 404 : 503,
    );
  return response.json();
}
export async function yahoo(path: string) {
  for (const host of ['query1', 'query2']) {
    try {
      return await getJSON(
        'https://' + host + '.finance.yahoo.com' + path,
        4500,
      );
    } catch (e) {
      if (e instanceof MarketError && e.status === 404) throw e;
      if (host === 'query2') throw e;
    }
  }
}
export function rawChart(symbol: string, range: Range) {
  return cached(
    'chart:' + symbol + ':' + range,
    range === '1D' ? 45000 : 120000,
    async () => {
      const [period, interval] = ranges[range];
      const json = await yahoo(
        '/v8/finance/chart/' +
          encodeURIComponent(symbol) +
          '?' +
          new URLSearchParams({ range: period, interval }),
      );
      const chart = json?.chart?.result?.[0];
      if (!chart?.meta?.symbol)
        throw new MarketError('No instrument was found for this ticker.', 404);
      return { meta: chart.meta, bars: barsFrom(chart, interval) };
    },
  );
}
function samples(prices: number[], n = 28) {
  return prices.length <= n
    ? prices
    : Array.from(
        { length: n },
        (_, i) => prices[Math.round((i * (prices.length - 1)) / (n - 1))],
      );
}
export async function quote(symbol: string): Promise<Quote> {
  const { meta: m, bars } = await rawChart(symbol, '1D');
  const latest = known(m.regularMarketPrice),
    stamp = isoTime(m.regularMarketTime);
  if (latest == null || !stamp)
    throw new MarketError('A dated quote is unavailable for this instrument.');
  const previous =
    known(m.previousClose) ??
    known(m.regularMarketPreviousClose) ??
    known(m.chartPreviousClose);
  const change =
    known(m.regularMarketChange) ??
    (previous == null ? null : latest - previous);
  const now = Date.now() / 1000,
    p = m.currentTradingPeriod;
  const phase = ['pre', 'regular', 'post'].find(
    (k) => p?.[k]?.start <= now && now < p[k].end,
  );
  const session =
    m.marketState ||
    (phase
      ? (
          {
            pre: 'Pre-market',
            regular: 'Market open',
            post: 'After hours',
          } as Record<string, string>
        )[phase]
      : p?.regular
        ? 'Outside regular session'
        : '');
  return {
    symbol: m.symbol,
    name: m.longName || m.shortName || m.symbol,
    price: latest,
    currency: m.currency || '',
    exchange: m.fullExchangeName || m.exchangeName || '',
    zone: m.exchangeTimezoneName || 'UTC',
    asOf: stamp,
    kind: m.instrumentType || '',
    previous,
    open:
      known(m.regularMarketOpen) ??
      (bars.length && Math.abs(m.regularMarketTime - bars[0].time) < 86400
        ? bars[0].open
        : null),
    change,
    percent:
      known(m.regularMarketChangePercent) ??
      (previous == null ? null : pct(latest, previous)),
    high: known(m.regularMarketDayHigh),
    low: known(m.regularMarketDayLow),
    yearHigh: known(m.fiftyTwoWeekHigh),
    yearLow: known(m.fiftyTwoWeekLow),
    volume: known(m.regularMarketVolume),
    session,
    source:
      'https://finance.yahoo.com/quote/' + encodeURIComponent(m.symbol) + '/',
    spark: samples(bars.map((b) => b.close)),
  };
}
export async function instrument(
  symbol: string,
  range: Range,
): Promise<Instrument> {
  const [q, series, matches] = await Promise.all([
    quote(symbol),
    rawChart(symbol, range),
    lookup(symbol).catch(() => [] as Match[]),
  ]);
  return {
    quote: { ...q, logo: matches.find((m) => m.symbol === q.symbol)?.logo },
    range,
    bars: series.bars,
  };
}
export async function quotes(symbols: string[]) {
  const result = await Promise.allSettled([...new Set(symbols)].map(quote));
  return result.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
}
function searchRaw(query: string, region: Edition = 'US') {
  return cached('lookup:' + region + ':' + query.toLowerCase(), 180000, () =>
    yahoo(
      '/v1/finance/search?' +
        new URLSearchParams({
          q: query,
          region,
          lang: editions[region][1],
          quotesCount: '12',
          newsCount: '8',
          enableFuzzyQuery: 'true',
          enableLogoUrl: 'true',
        }),
    ),
  );
}
export async function lookup(query: string): Promise<Match[]> {
  const j = await searchRaw(query);
  return (j?.quotes || [])
    .filter(
      (v: any) =>
        typeof v.symbol === 'string' &&
        isTicker(v.symbol) &&
        [
          'EQUITY',
          'ETF',
          'INDEX',
          'CURRENCY',
          'CRYPTOCURRENCY',
          'FUTURE',
          'MUTUALFUND',
        ].includes(v.quoteType),
    )
    .map((v: any) => ({
      symbol: v.symbol,
      name: v.longname || v.shortname || v.symbol,
      logo:
        typeof v.logoUrl === 'string' &&
        /^https:\/\/s\.yimg\.com\/lb\/brands\//.test(v.logoUrl)
          ? v.logoUrl
          : undefined,
      exchange: v.exchDisp || v.exchange || '',
      kind: v.typeDisp || v.quoteType,
    }));
}
export async function news(
  query: string,
  region: Edition = 'US',
): Promise<Headline[]> {
  const j = await searchRaw(query, region);
  return (j?.news || []).flatMap((n: any) => {
    const url = sourceUrl(n.link);
    return n.title && url
      ? [
          {
            title: n.title,
            url,
            date: isoTime(n.providerPublishTime),
            publisher: n.publisher || 'Yahoo Finance',
          },
        ]
      : [];
  });
}
export function movers(screen: Screen): Promise<Mover[]> {
  return cached('screen:' + screen, 120000, async () => {
    const j = await yahoo(
      '/v1/finance/screener/predefined/saved?' +
        new URLSearchParams({
          scrIds: screen,
          count: '50',
          region: 'US',
          lang: 'en-US',
        }),
    );
    const rows = j?.finance?.result?.[0]?.quotes;
    if (!Array.isArray(rows))
      throw new MarketError('Market movers are temporarily unavailable.');
    return rows
      .filter(
        (v: any) =>
          typeof v.symbol === 'string' &&
          isTicker(v.symbol) &&
          known(v.regularMarketPrice) != null,
      )
      .map((v: any) => ({
        symbol: v.symbol,
        name: v.longName || v.shortName || v.symbol,
        price: v.regularMarketPrice,
        currency: v.currency || '',
        percent: known(v.regularMarketChangePercent),
        volume: known(v.regularMarketVolume),
        asOf: isoTime(v.regularMarketTime),
      }));
  });
}

export async function timeseries(
  symbol: string,
  fields: string[],
  years: number,
) {
  return yahoo(
    '/ws/fundamentals-timeseries/v1/finance/timeseries/' +
      encodeURIComponent(symbol) +
      '?' +
      new URLSearchParams({
        symbol,
        type: fields.join(','),
        period1: String(Math.floor(Date.now() / 1000) - years * 366 * 86400),
        period2: String(Math.ceil(Date.now() / 1000)),
      }),
  );
}
const valuationLabels: Record<string, string> = {
  trailingMarketCap: 'Market cap',
  trailingPeRatio: 'Trailing P/E ratio',
  trailingForwardPeRatio: 'Forward P/E ratio',
  trailingDividendYield: 'Dividend yield',
  trailingEnterpriseValue: 'Enterprise value',
  trailingPbRatio: 'Price to book ratio',
  trailingDilutedEPS: 'Diluted earnings per share',
};
export function valuations(
  symbol: string,
): Promise<{ field: string; raw: number; label: string; value: string }[]> {
  return cached('valuation:' + symbol, 900000, async () => {
    const doc = await timeseries(symbol, Object.keys(valuationLabels), 1);
    return (doc?.timeseries?.result || []).flatMap((r: any) => {
      const field = r.meta?.type?.[0],
        label = valuationLabels[field];
      if (!label) return [];
      const point = (r[field] || [])
        .filter(
          (p: any) =>
            p?.asOfDate &&
            typeof (p.reportedValue?.raw ?? p.dataValue) === 'number',
        )
        .sort((a: any, b: any) => b.asOfDate.localeCompare(a.asOfDate))[0];
      if (!point) return [];
      const n = point.reportedValue?.raw ?? point.dataValue;
      const amount =
        field === 'trailingDividendYield'
          ? (n * 100).toFixed(2) + '%'
          : price(
              n,
              point.currencyCode || '',
              field === 'trailingMarketCap' ||
                field === 'trailingEnterpriseValue',
            );
      return [{ field, raw: n, label, value: amount + ' · ' + point.asOfDate }];
    });
  });
}
export async function quoteRatios(symbol: string) {
  const rows = await valuations(symbol).catch(() => []);
  const get = (key: string) => rows.find((r) => r.field === key)?.raw;
  return {
    marketCap: get('trailingMarketCap'),
    trailingPE: get('trailingPeRatio'),
    forwardPE: get('trailingForwardPeRatio'),
    dividendYield: get('trailingDividendYield'),
    eps: get('trailingDilutedEPS'),
  };
}
