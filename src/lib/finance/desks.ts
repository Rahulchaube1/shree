import { editions, type Edition } from './world';
import { JSDOM } from 'jsdom';
import { cached, getJSON, MarketError, news, rawChart } from './providers';
import { compared, type Headline } from './market';
import {
  agencies,
  countries,
  overnightRecord,
  closeSeries,
  completedSessions,
  indicators,
  macroRecord,
  matchClose,
  releaseRecord,
  seriesURL,
  type Agency,
  type Metric,
  type Country,
} from './insights';

export const sectorMarkets = {
  US: {
    benchmark: 'SPY',
    name: 'S&P 500 ETF',
    sectors: {
      XLC: 'Communication services',
      XLY: 'Consumer discretionary',
      XLP: 'Consumer staples',
      XLE: 'Energy',
      XLF: 'Financials',
      XLV: 'Health care',
      XLI: 'Industrials',
      XLB: 'Materials',
      XLRE: 'Real estate',
      XLK: 'Technology',
      XLU: 'Utilities',
    },
  },
  India: {
    benchmark: '^NSEI',
    name: 'Nifty 50',
    sectors: {
      '^NSEBANK': 'Banks',
      '^CNXIT': 'Information technology',
      '^CNXAUTO': 'Automobiles',
      '^CNXFMCG': 'Consumer staples',
      '^CNXMETAL': 'Metals',
      '^CNXPHARMA': 'Pharmaceuticals',
      '^CNXREALTY': 'Real estate',
      '^CNXENERGY': 'Energy',
      '^CNXPSUBANK': 'Public sector banks',
    },
  },
};
export type SectorRange = '1M' | '3M' | '1Y';
export async function sectorBoard(
  region: keyof typeof sectorMarkets,
  range: SectorRange,
) {
  const market = sectorMarkets[region],
    entries = Object.entries(market.sectors);
  const ref = await rawChart(market.benchmark, range);
  if (ref.meta.symbol !== market.benchmark)
    throw new MarketError('Benchmark identifier did not match.');
  const zone = region === 'India' ? 'Asia/Kolkata' : 'America/New_York';
  const now = Date.now(),
    closed = completedSessions(
      ref.bars,
      ref.meta.currentTradingPeriod?.regular?.end,
      zone,
      now,
    );
  const first = closed[0]?.day,
    last = closed.at(-1)?.day;
  if (!first || !last || first === last)
    throw new MarketError('The benchmark has insufficient price history.');
  async function row([symbol, name]: [string, string]) {
    try {
      const data = await rawChart(symbol, range),
        pairs = compared(
          completedSessions(
            data.bars,
            data.meta.currentTradingPeriod?.regular?.end,
            zone,
            now,
          ),
          closed,
          range,
        );
      if (data.meta.symbol !== symbol) return null;
      const end = pairs.at(-1);
      if (
        !end ||
        pairs.length < 2 ||
        pairs[0].day !== first ||
        end.day !== last
      )
        return null;
      return {
        symbol,
        name,
        change: end.base,
        benchmarkChange: end.peer,
        spread: end.base - end.peer,
        from: first,
        through: last,
        source:
          'https://finance.yahoo.com/quote/' +
          encodeURIComponent(symbol) +
          '/history/',
      };
    } catch {
      return null;
    }
  }
  const result: Awaited<ReturnType<typeof row>>[] = [];
  for (let i = 0; i < entries.length; i += 4)
    result.push(...(await Promise.all(entries.slice(i, i + 4).map(row))));
  const items = result
    .flatMap((r) => (r ? [r] : []))
    .sort((a, b) => b.spread - a.spread);
  return {
    region,
    range,
    benchmark: market.benchmark,
    benchmarkName: market.name,
    items,
    missing: entries
      .filter(([id]) => !items.some((r) => r.symbol === id))
      .map((e) => e[1]),
    from: first,
    through: last,
  };
}
export type SectorBoard = Awaited<ReturnType<typeof sectorBoard>>;
async function getText(url: string, accept: string) {
  const response = await fetch(url, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8500),
    headers: {
      Accept: accept,
      'User-Agent': 'Qknows Finance (https://qknow.everestqai.com)',
    },
  });
  if (!response.ok)
    throw new MarketError('The publisher could not be reached.');
  return response.text();
}
async function feed(url: string) {
  const xml = await getText(
    url,
    'application/rss+xml, application/xml, text/xml, */*',
  );
  const dom = new JSDOM(xml, { contentType: 'application/xml' });
  try {
    const doc = dom.window.document;
    if (!['rss', 'RDF'].includes(doc.documentElement.localName))
      throw new MarketError('The publisher returned an unreadable feed.');
    return Array.from(doc.getElementsByTagNameNS('*', 'item'))
      .slice(0, 65)
      .map((node) => {
        const text = (name: string) =>
          node.getElementsByTagNameNS('*', name)[0]?.textContent?.trim() || '';
        return {
          title: text('title'),
          link: text('link'),
          stamp: text('pubDate') || text('date'),
          publisher: text('source'),
        };
      });
  } finally {
    dom.window.close();
  }
}
export async function officialWire() {
  const ids = Object.keys(agencies) as Agency[];
  const results = await Promise.allSettled(
    ids.map((id) =>
      cached('wire:' + id, 300000, async () => {
        const raw = await feed(agencies[id].feed),
          checked = new Date().toISOString();
        const rows = raw.flatMap((r) => {
          const entry = releaseRecord(id, r.title, r.link, r.stamp, checked);
          return entry ? [entry] : [];
        });
        if (raw.length && !rows.length)
          throw new MarketError(
            'The feed has no identifiable release records.',
          );
        return rows.slice(0, 24);
      }),
    ),
  );
  const missing = ids.filter((_, i) => results[i].status === 'rejected');
  if (missing.length === ids.length)
    throw new MarketError(
      'The official release feeds are currently unavailable.',
    );
  const items = results
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  return { items, missing };
}
const marketTopic: Partial<Record<Edition, string>> = {
  DE: 'Aktienmarkt',
  FR: 'marchés boursiers',
  BR: 'bolsa de valores',
  ES: 'mercado bursátil',
  IT: 'mercato azionario',
  MX: 'bolsa de valores',
  AR: 'mercado bursátil',
  CL: 'mercado bursátil',
  CO: 'mercado bursátil',
  JP: '株式市場',
  HK: '股票市場',
  TW: '股票市場',
  KR: '주식시장',
  ID: 'pasar saham',
  SA: 'سوق الأسهم',
  AE: 'سوق الأسهم',
  EG: 'البورصة',
};
export async function reporting(query: string, region: Edition) {
  const lower = query.toLowerCase(),
    variants: Record<string, string> = {
      'reliance.ns': 'Reliance Industries',
      '^nsei': 'Nifty 50',
      '^gspc': 'S&P 500',
      '^ixic': 'Nasdaq Composite',
    };
  const requested =
    lower === 'stock market' ? marketTopic[region] || query : query;
  const result = await Promise.allSettled([
    cached('report:' + region + ':' + lower, 180000, async () => {
      let phrase = variants[lower] || requested;
      if (!variants[lower] && /^[A-Z]{1,6}(?:[.-][A-Z]{1,3})?$/.test(query)) {
        const chart = await rawChart(query, '1M').catch(() => null);
        const name = chart?.meta?.longName || chart?.meta?.shortName;
        if (
          chart?.meta?.symbol === query &&
          typeof name === 'string' &&
          name.trim()
        )
          phrase = name.slice(0, 100);
      }
      const params = new URLSearchParams({
        q: phrase + ' when:10d',
        hl: editions[region][1],
        gl: region,
        ceid: region + ':' + editions[region][2],
      });
      const rows = await feed('https://news.google.com/rss/search?' + params);
      return rows.flatMap((r) => {
        let url: URL;
        try {
          url = new URL(r.link);
        } catch {
          return [];
        }
        const time = Date.parse(r.stamp);
        if (
          url.origin !== 'https://news.google.com' ||
          !r.publisher ||
          !r.title ||
          !Number.isFinite(time)
        )
          return [];
        const tail = ' - ' + r.publisher;
        return [
          {
            title: r.title.endsWith(tail)
              ? r.title.slice(0, -tail.length)
              : r.title,
            url: url.href,
            date: new Date(time).toISOString(),
            publisher: r.publisher,
          },
        ];
      });
    }),
    news(requested, region),
  ]);
  if (result.every((r) => r.status === 'rejected'))
    throw new MarketError('The reporting feeds are currently unavailable.');
  const seen = new Set<string>(),
    items: Headline[] = [];
  const pool = result
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((a, b) => Date.parse(b.date || '') - Date.parse(a.date || ''));
  for (const row of pool) {
    const time = Date.parse(row.date || ''),
      id = row.title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
    if (
      !id ||
      seen.has(id) ||
      seen.has(row.url) ||
      !Number.isFinite(time) ||
      time < Date.now() - 10 * 86400000 ||
      time > Date.now() + 60000
    )
      continue;
    seen.add(id);
    seen.add(row.url);
    items.push(row);
    if (items.length === 35) break;
  }
  return {
    items,
    missing: ['Google News', 'Yahoo Finance'].filter(
      (_, i) => result[i].status === 'rejected',
    ),
  };
}
export async function economicBoard(country: Country) {
  const ids = Object.keys(indicators) as Metric[];
  const records = await Promise.allSettled(
    ids.map((id) =>
      cached('wdi:' + country + ':' + id, 3600000, async () => {
        const individual = seriesURL(country, id);
        const doc = await getJSON(individual, 7500).catch(() => null);
        const record = macroRecord(doc, country, id, new Date().toISOString());
        if (record) return record;

        // World Bank also serves this indicator for multiple economies in one release.
        const codes = Object.keys(countries);
        const group = Math.floor(codes.indexOf(country) / 12);
        const batch = await cached(
          'wdi-batch:' + group + ':' + id,
          3600000,
          async () => {
            const year = new Date().getUTCFullYear();
            const url =
              'https://api.worldbank.org/v2/country/' +
              codes.slice(group * 12, group * 12 + 12).join(';') +
              '/indicator/' +
              id +
              '?' +
              new URLSearchParams({
                format: 'json',
                source: '2',
                date: year - 19 + ':' + year,
                per_page: '300',
              });
            const data = await getJSON(url, 11000);
            if (String(data?.[0]?.sourceid) !== '2' || !Array.isArray(data[1]))
              throw new MarketError('The indicator release could not be read.');
            return { data, url, observed: new Date().toISOString() };
          },
        );
        const retry = macroRecord(batch.data, country, id, batch.observed);
        if (!retry)
          throw new MarketError(
            'No dated observation was returned for this economy.',
          );
        return { ...retry, api: batch.url };
      }),
    ),
  );
  const items = records.flatMap((r) =>
    r.status === 'fulfilled' && r.value ? [r.value] : [],
  );
  if (records.every((r) => r.status === 'rejected'))
    throw new MarketError(
      'World Bank observations could not be loaded. Please retry.',
    );
  return {
    country,
    name: countries[country],
    items,
    missing: ids.filter((id) => !items.some((r) => r.id === id)),
  };
}
export type Economy = Awaited<ReturnType<typeof economicBoard>>;
export async function closing(symbol: keyof typeof closeSeries) {
  const end = new Date(),
    checkedAt = end.toISOString(),
    start = new Date(end.valueOf() - 15 * 86400000).toISOString().slice(0, 10);
  const series = closeSeries[symbol];
  const [csv, chart] = await Promise.all([
    cached('fred:' + series, 300000, () =>
      getText(
        'https://fred.stlouisfed.org/graph/fredgraph.csv?' +
          new URLSearchParams({ id: series, cosd: start }),
        'text/csv, */*',
      ),
    ),
    rawChart(symbol, '1M'),
  ]);
  const zone = 'America/New_York',
    day = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(end);
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(end),
  );
  const complete =
    hour >= 17
      ? day
      : new Date(Date.parse(day) - 86400000).toISOString().slice(0, 10);
  if (chart.meta.symbol !== symbol) return { item: null };
  return { item: matchClose(symbol, chart.bars, csv, complete, checkedAt) };
}

export function overnight() {
  return cached('fed:overnight', 300000, async () => {
    const from = new Date(Date.now() - 15 * 86400000)
      .toISOString()
      .slice(0, 10);
    const [ny, fred] = await Promise.all([
      getJSON(
        'https://markets.newyorkfed.org/api/rates/unsecured/effr/last/20.json',
      ),
      getText(
        'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFF&cosd=' + from,
        'text/csv, */*',
      ).catch(() => ''),
    ]);
    const record = overnightRecord(ny, fred, new Date().toISOString());
    if (!record)
      throw new MarketError('No dated federal funds rate was returned.');
    return record;
  });
}
