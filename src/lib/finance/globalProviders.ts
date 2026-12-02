import { JSDOM } from 'jsdom';
import { cached, getJSON, MarketError } from './providers';
import type {
  Coin,
  RatesDay,
  FxBook,
  OptionChain,
  ChainRow,
  OptionSide,
  Disclosure,
} from './world';
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const amount = (v: unknown) => {
  if (v == null || (typeof v !== 'number' && typeof v !== 'string'))
    return null;
  const s = String(v).trim().replaceAll(',', '');
  return s && Number.isFinite(Number(s)) ? Number(s) : null;
};
const dateTime = (v: unknown) =>
  typeof v === 'string' && Number.isFinite(Date.parse(v))
    ? new Date(v).toISOString()
    : null;
export const ecbURL =
  'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml';
export function exchangeBook(feed: 'ecb' | 'world'): Promise<FxBook> {
  return cached('fxbook:' + feed, 900000, async () => {
    if (feed === 'world') {
      const j = await getJSON('https://open.er-api.com/v6/latest/USD');
      if (
        j.result !== 'success' ||
        j.base_code !== 'USD' ||
        !(j.time_last_update_unix > 0)
      )
        throw new MarketError('Worldwide reference rates are unavailable.');
      const rates: Record<string, number> = {};
      for (const [code, value] of Object.entries(j.rates ?? {}))
        if (/^[A-Z]{3}$/.test(code) && typeof value === 'number' && value > 0)
          rates[code] = value;
      if (rates.USD !== 1 || Object.keys(rates).length < 2)
        throw new MarketError('The rate table is incomplete.');
      const asOf = new Date(j.time_last_update_unix * 1000).toISOString();
      return {
        checkedAt: new Date().toISOString(),
        provider: 'ExchangeRate-API',
        source: 'https://www.exchangerate-api.com',
        asOf,
        days: [{ date: asOf.slice(0, 10), rates }],
      };
    }
    const res = await fetch(ecbURL, {
      cache: 'no-store',
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) throw new MarketError('The ECB feed is unavailable.');
    const dom = new JSDOM(await res.text(), { contentType: 'application/xml' });
    try {
      const days: RatesDay[] = [];
      for (const node of dom.window.document.querySelectorAll('[time]')) {
        const date = node.getAttribute('time') || '';
        if (!dayPattern.test(date)) continue;
        const rates: Record<string, number> = { EUR: 1 };
        for (const row of node.querySelectorAll('[currency][rate]')) {
          const code = row.getAttribute('currency')!,
            value = amount(row.getAttribute('rate'));
          if (/^[A-Z]{3}$/.test(code) && value != null && value > 0)
            rates[code] = value;
        }
        if (Object.keys(rates).length > 1) days.push({ date, rates });
      }
      days.sort((a, b) => a.date.localeCompare(b.date));
      if (!days.length)
        throw new MarketError('The ECB returned no dated rates.');
      return {
        days,
        asOf: days.at(-1)!.date,
        checkedAt: new Date().toISOString(),
        provider: 'European Central Bank',
        source:
          'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',
      };
    } finally {
      dom.window.close();
    }
  });
}
const gecko = 'https://api.coingecko.com/api/v3';
export function coins(page: number, query: string): Promise<Coin[]> {
  return cached('coinrank:' + page + ':' + query, 90000, async () => {
    const params = new URLSearchParams({
      vs_currency: 'usd',
      order: 'market_cap_desc',
      per_page: '35',
      page: String(page),
      sparkline: 'false',
    });
    if (query) {
      const matches = await getJSON(
        gecko + '/search?' + new URLSearchParams({ query }),
      );
      const ids = (matches.coins || [])
        .map((r: any) => r.id)
        .filter(
          (id: unknown) => typeof id === 'string' && /^[a-z0-9._-]+$/.test(id),
        )
        .slice(0, 35);
      if (!ids.length) return [];
      params.set('ids', ids.join(','));
    }
    const list = await getJSON(gecko + '/coins/markets?' + params);
    if (!Array.isArray(list))
      throw new MarketError('Crypto rankings are unavailable.');
    return list
      .filter((r) => typeof r.id === 'string' && typeof r.symbol === 'string')
      .map((r) => ({
        id: r.id,
        symbol: r.symbol.toUpperCase(),
        name: r.name,
        logo: /^https:\/\/(?:coin-images|assets)\.coingecko\.com\/coins\//.test(
          r.image,
        )
          ? r.image
          : null,
        rank: amount(r.market_cap_rank),
        price: amount(r.current_price),
        change: amount(r.price_change_percentage_24h),
        cap: amount(r.market_cap),
        volume: amount(r.total_volume),
        asOf: dateTime(r.last_updated),
      }));
  });
}
export function optionChain(
  symbol: string,
  offset: number,
  from: string,
  to: string,
): Promise<OptionChain> {
  return cached(
    ['nas-option', symbol, offset, from, to].join(':'),
    60000,
    async () => {
      const params = new URLSearchParams({
        assetclass: 'stocks',
        limit: '50',
        offset: String(offset),
      });
      if (from) params.set('fromdate', from);
      if (to) params.set('todate', to);
      const j = await getJSON(
        'https://api.nasdaq.com/api/quote/' +
          encodeURIComponent(symbol) +
          '/option-chain?' +
          params,
        10000,
      );
      const data = j?.data;
      if (!Array.isArray(data?.table?.rows))
        throw new MarketError(
          'Nasdaq has no listed options for this request.',
          404,
        );
      let expiry = '';
      const rows: ChainRow[] = [];
      for (const r of data.table.rows) {
        if (r.expirygroup) expiry = r.expirygroup;
        const strike = amount(r.strike);
        if (strike == null) continue;
        const osi =
          typeof r.drillDownURL === 'string'
            ? r.drillDownURL.match(/(\d{2})(\d{2})(\d{2})[cp]\d{8}$/i)
            : null;
        const day = osi ? '20' + osi[1] + '-' + osi[2] + '-' + osi[3] : expiry;
        if (!day) continue;
        const side = (s: 'c' | 'p'): OptionSide => ({
          last: amount(r[s + '_Last']),
          bid: amount(r[s + '_Bid']),
          ask: amount(r[s + '_Ask']),
          volume: amount(r[s + '_Volume']),
          oi: amount(r[s + '_Openinterest']),
        });
        rows.push({ expiry: day, strike, call: side('c'), put: side('p') });
      }
      return {
        symbol,
        lastTrade: typeof data.lastTrade === 'string' ? data.lastTrade : null,
        source:
          'https://www.nasdaq.com/market-activity/stocks/' +
          symbol.toLowerCase() +
          '/option-chain',
        rows,
        offset,
        total: amount(data.totalRecord) ?? rows.length,
      };
    },
  );
}
async function managerFilings(
  manager: string,
  since: string,
  through: string,
): Promise<Disclosure[]> {
  let ids: string[] = [];
  if (/^\d{1,10}$/.test(manager)) ids = [manager];
  else {
    const lookup = await getJSON(
      'https://efts.sec.gov/LATEST/search-index?' +
        new URLSearchParams({ keysTyped: manager }),
    );
    if (!Array.isArray(lookup?.hits?.hits))
      throw new MarketError('SEC manager lookup is unavailable.');
    ids = lookup.hits.hits
      .map((h: any) => String(h._id))
      .filter((id: string) => /^\d{1,10}$/.test(id))
      .slice(0, 4);
  }
  const batches = await Promise.allSettled(
    ids.map(async (id) => {
      const cik = id.padStart(10, '0'),
        j = await getJSON(
          'https://data.sec.gov/submissions/CIK' + cik + '.json',
          10000,
        );
      const f = j?.filings?.recent;
      if (Number(j?.cik) !== Number(cik) || !Array.isArray(f?.form))
        throw new MarketError('SEC issuer records are unavailable.');
      const rows: Disclosure[] = [];
      for (let i = 0; i < f.form.length; i++) {
        const accession = f.accessionNumber?.[i],
          date = f.filingDate?.[i];
        if (
          !/^13F-HR(?:\/A)?$/.test(f.form[i]) ||
          !/^\d{10}-\d{2}-\d{6}$/.test(accession) ||
          !dayPattern.test(date) ||
          date < since ||
          date > through
        )
          continue;
        rows.push({
          id: accession,
          name: j.name,
          filed: date,
          period: dayPattern.test(f.reportDate?.[i]) ? f.reportDate[i] : null,
          url: filingLink(cik, accession),
        });
      }
      return rows;
    }),
  );
  if (ids.length && batches.every((b) => b.status === 'rejected'))
    throw new MarketError('SEC issuer records are unavailable.');
  return batches
    .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .sort((a, b) => b.filed.localeCompare(a.filed))
    .slice(0, 35);
}
function filingLink(cik: string, accession: string) {
  return (
    'https://www.sec.gov/Archives/edgar/data/' +
    Number(cik) +
    '/' +
    accession.replaceAll('-', '') +
    '/' +
    accession +
    '-index.html'
  );
}
export function disclosures(manager: string): Promise<Disclosure[]> {
  return cached('13f:' + manager, 300000, async () => {
    const now = new Date();
    const params = new URLSearchParams({
      forms: '13F-HR',
      startdt: new Date(now.getTime() - 91 * 86400000)
        .toISOString()
        .slice(0, 10),
      enddt: now.toISOString().slice(0, 10),
      dateRange: 'custom',
    });
    if (manager)
      return managerFilings(
        manager,
        params.get('startdt')!,
        params.get('enddt')!,
      );
    const j = await getJSON(
      'https://efts.sec.gov/LATEST/search-index?' + params,
      11000,
    );
    if (!Array.isArray(j?.hits?.hits))
      throw new MarketError('SEC filings could not be loaded.');
    const seen = new Set<string>();
    const out: Disclosure[] = [];
    for (const hit of j.hits.hits) {
      const s = hit._source,
        id = s?.adsh,
        cik = s?.ciks?.[0];
      if (
        !/^\d{10}-\d{2}-\d{6}$/.test(id) ||
        !/^\d{1,10}$/.test(cik) ||
        !dayPattern.test(s.file_date) ||
        seen.has(id) ||
        !/^13F-HR(?:\/A)?$/.test(s.form)
      )
        continue;
      seen.add(id);
      out.push({
        id,
        name: (s.display_names?.[0] || 'Reporting manager').replace(
          /\s*\(CIK \d+\).*$/,
          '',
        ),
        filed: s.file_date,
        period: dayPattern.test(s.period_ending) ? s.period_ending : null,
        url: filingLink(cik, id),
      });
    }
    return out.sort((a, b) => b.filed.localeCompare(a.filed)).slice(0, 35);
  });
}
