import { reporting } from './desks';
import { filingRecord } from './insights';
import 'server-only';
import {
  cached,
  getJSON,
  MarketError,
  timeseries,
  valuations,
} from './providers';
import { fromFacts, fromYahooFacts, yahooFields } from './statements';
import { yahooCalendar, exchangeCalendar, type DayCalendar } from './earnings';
import {
  isTicker,
  type Company,
  type Earnings,
  type Filing,
  type Forecast,
  type Statement,
} from './market';

const nasdaq = 'https://api.nasdaq.com/api/';
const financeHome = 'https://www.nasdaq.com/market-activity/stocks/';
export async function filings(symbol: string) {
  const index = await cached('sec-index', 86400000, async () => {
    const doc = await getJSON('https://www.sec.gov/files/company_tickers.json');
    return new Map(
      Object.values(doc).map((v: any) => [
        v.ticker,
        String(v.cik_str).padStart(10, '0'),
      ]),
    );
  });
  const cik = index.get(symbol.replace('.', '-'));
  if (!cik) return { url: null, rows: [], cik: '', industry: '' };
  const doc = await getJSON(
    'https://data.sec.gov/submissions/CIK' + cik + '.json',
  );
  if (Number(doc.cik) !== Number(cik)) throw new Error('SEC issuer mismatch.');
  const checkedAt = new Date().toISOString();
  const rec = doc.filings?.recent;
  const rows: Filing[] = [];
  for (let i = 0; rec?.form && i < rec.form.length && rows.length < 12; i++) {
    const filing = filingRecord(
      cik,
      doc.cik,
      rec.form[i],
      rec.accessionNumber?.[i],
      rec.primaryDocument?.[i],
      rec.filingDate?.[i],
      rec.primaryDocDescription?.[i],
      checkedAt,
    );
    if (filing) rows.push(filing);
  }
  return {
    rows,
    url: 'https://www.sec.gov/edgar/browse/?CIK=' + cik,
    cik,
    industry: String(doc.sicDescription || ''),
  };
}
const tabNames: Record<string, string> = {
  incomeStatementTable: 'Income statement',
  balanceSheetTable: 'Balance sheet',
  cashFlowTable: 'Cash flow',
  financialRatiosTable: 'Ratios',
};
function statements(raw: any): Statement[] {
  return Object.entries(tabNames).flatMap(([key, name]) => {
    const table = raw?.[key];
    if (!table?.rows?.length || !table.headers) return [];
    const keys = Object.keys(table.headers).filter(
      (k) => k !== 'value1' && table.headers[k],
    );
    return [
      {
        name,
        periods: keys.map((k) => String(table.headers[k])),
        rows: table.rows
          .filter((r: any) => r.value1)
          .map((r: any) => ({
            label: String(r.value1),
            values: keys.map((k) => String(r[k] ?? '—')),
          })),
      },
    ];
  });
}
export function company(symbol: string, quarter: boolean): Promise<Company> {
  return cached('company:' + symbol + ':' + quarter, 600000, async () => {
    const us = /^[A-Z]{1,6}(?:[-.][AB])?$/.test(symbol);
    const path = encodeURIComponent(symbol.toLowerCase().replace('-', '.'));
    const coverage: string[] = [];
    async function optional<T>(label: string, p: Promise<T>, fallback: T) {
      try {
        return await p;
      } catch {
        coverage.push(label);
        return fallback;
      }
    }
    const [headlines, sec, fin, summary, reports] = await Promise.all([
      optional(
        'Headlines',
        reporting(symbol, /\.(NS|BO)$/.test(symbol) ? 'IN' : 'US').then((r) =>
          r.items.slice(0, 12),
        ),
        [],
      ),
      us
        ? optional('SEC filings', filings(symbol), {
            url: null,
            rows: [],
            cik: '',
            industry: '',
          })
        : { url: null, rows: [], cik: '', industry: '' },
      us
        ? optional(
            'Financial statements',
            getJSON(
              nasdaq +
                'company/' +
                path +
                '/financials?frequency=' +
                (quarter ? '2' : '1'),
            ),
            null,
          )
        : null,
      us
        ? optional(
            'Company statistics',
            getJSON(nasdaq + 'quote/' + path + '/summary?assetclass=stocks'),
            null,
          )
        : null,
      us
        ? optional(
            'Earnings history',
            getJSON(nasdaq + 'company/' + path + '/earnings-surprise'),
            null,
          )
        : null,
    ]);
    let financialURL = us ? financeHome + path + '/financials' : null;
    let statementUnits =
      'Nasdaq reports monetary amounts in thousands, except per-share figures and ratios.';
    let breakdown = statements(fin?.data);
    let history = (reports?.data?.earningsSurpriseTable?.rows || []).map(
      (r: any) => ({
        quarter: r.fiscalQtrEnd,
        date: r.dateReported,
        actual: r.eps,
        estimate: r.consensusForecast,
        surprise: r.percentageSurprise,
      }),
    );
    let earningsNote = '';
    let supplement:
      | { statements: Statement[]; reports: Company['reports'] }
      | undefined;
    if ((!breakdown.length || !history.length) && sec.cik) {
      try {
        const facts = await cached(
          'sec-facts:' + sec.cik,
          3600000,
          async () => {
            const doc = await getJSON(
              'https://data.sec.gov/api/xbrl/companyfacts/CIK' +
                sec.cik +
                '.json',
            );
            return {
              annual: fromFacts(doc, false),
              quarterly: fromFacts(doc, true),
            };
          },
        );
        supplement = quarter ? facts.quarterly : facts.annual;
        if (!breakdown.length && supplement.statements.length) {
          breakdown = supplement.statements;
          financialURL = sec.url;
          statementUnits =
            'SEC filings. Monetary amounts in millions of the stated currency, except diluted earnings per share.';
        }
        if (!history.length && supplement.reports.length) {
          history = supplement.reports;
          earningsNote =
            'Diluted earnings per share from SEC filings. Dates are filing dates for the displayed figures.';
        }
      } catch {}
    }
    if (!breakdown.length && /^[A-Z0-9][A-Z0-9.\-]{0,15}$/.test(symbol)) {
      try {
        const doc = await timeseries(
          symbol,
          yahooFields.map((f) => (quarter ? 'quarterly' : 'annual') + f),
          6,
        );
        supplement = fromYahooFacts(doc, quarter);
        if (supplement.statements.length) {
          breakdown = supplement.statements;
          financialURL =
            'https://finance.yahoo.com/quote/' +
            encodeURIComponent(symbol) +
            '/financials/';
          statementUnits =
            'Yahoo Finance. Monetary amounts in millions of the stated currency, except diluted earnings per share.';
        }
        if (!history.length && supplement.reports.length) {
          history = supplement.reports;
          earningsNote =
            'Diluted earnings per share from Yahoo Finance, grouped by fiscal period.';
        }
      } catch {}
    }
    const stats = Object.values(summary?.data?.summaryData || {}).flatMap(
      (r: any) =>
        r.label && r.value && r.value !== 'N/A'
          ? [{ label: String(r.label), value: String(r.value) }]
          : [],
    );
    if (!stats.length && /^[A-Z0-9][A-Z0-9.\-]{0,15}$/.test(symbol)) {
      const extra = await valuations(symbol).catch(() => []);
      stats.push(...extra);
    }
    if (sec.industry && !stats.some((r) => r.label === 'Industry'))
      stats.push({ label: 'Industry', value: sec.industry });
    return {
      news: headlines,
      filings: sec.rows,
      filingURL: sec.url,
      financialURL,
      statementUnits,
      earningsNote,
      statements: breakdown,
      stats,
      reports: history,
      coverage: coverage.filter((label) =>
        label === 'Financial statements'
          ? !breakdown.length
          : label === 'Earnings history'
            ? !history.length
            : label === 'Company statistics'
              ? !stats.length
              : true,
      ),
    };
  });
}
export function calendar(day: string): Promise<DayCalendar> {
  return cached('calendar:' + day, 300000, async () => {
    try {
      const json = await getJSON(
        nasdaq + 'calendar/earnings?date=' + day,
        3000,
      );
      if (!json?.data || Number(json.status?.rCode || 200) >= 400)
        throw new MarketError(
          'The earnings calendar is temporarily unavailable.',
        );
      const items = (json.data.rows || [])
        .filter((r: any) => r.symbol && isTicker(r.symbol))
        .map((r: any) => ({
          symbol: r.symbol,
          name: r.name || r.symbol,
          when:
            (
              {
                'time-after-hours': 'After close',
                'time-pre-market': 'Before open',
                'time-not-supplied': 'Time unconfirmed',
              } as Record<string, string>
            )[r.time] || 'Time unconfirmed',
          quarter: r.fiscalQuarterEnding || '—',
          estimate: r.epsForecast || '—',
          lastEPS: r.lastYearEPS || '—',
          estimates: r.noOfEsts || '—',
          reported: r.eps || '—',
        }));
      return {
        items,
        publisher: 'Nasdaq',
        source: 'https://www.nasdaq.com/market-activity/earnings?date=' + day,
      };
    } catch {
      try {
        return await yahooCalendar(day);
      } catch {
        return exchangeCalendar(day);
      }
    }
  });
}
function stringArray(v: unknown): unknown[] {
  try {
    const a = typeof v === 'string' ? JSON.parse(v) : v;
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
export function forecasts(): Promise<Forecast[]> {
  return cached('forecasts', 120000, async () => {
    const data = await getJSON(
      'https://gamma-api.polymarket.com/events?tag_slug=finance&active=true&closed=false&limit=18&order=volume24hr&ascending=false',
    );
    if (!Array.isArray(data))
      throw new MarketError('Forecast markets are temporarily unavailable.');
    return data.flatMap((event: any) => {
      if (!event.slug || !event.active || event.closed) return [];
      const market = (event.markets || [])
        .filter(
          (m: any) => m.active && !m.closed && m.acceptingOrders !== false,
        )
        .sort(
          (a: any, b: any) =>
            Number(b.volume24hr || 0) - Number(a.volume24hr || 0),
        )[0];
      if (!market) return [];
      const labels = stringArray(market.outcomes),
        values = stringArray(market.outcomePrices);
      const outcomes = labels.flatMap((name, i) => {
        const raw = values[i];
        const n = raw === null || raw === '' ? NaN : Number(raw);
        return typeof name === 'string' &&
          Number.isFinite(n) &&
          n >= 0 &&
          n <= 1
          ? [{ name, probability: n }]
          : [];
      });
      if (outcomes.length !== labels.length || !outcomes.length) return [];
      return [
        {
          question: market.question || event.title,
          url: 'https://polymarket.com/event/' + encodeURIComponent(event.slug),
          outcomes,
          volume:
            typeof market.volume24hr === 'number' ? market.volume24hr : null,
          updated: market.updatedAt || event.updatedAt || null,
          end: market.endDate || event.endDate || null,
        },
      ];
    });
  });
}
