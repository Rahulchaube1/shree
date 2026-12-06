import {
  address,
  body,
  chart,
  doc,
  json,
  longCache,
  num,
  number,
  plain,
  record,
  result,
  rows,
  words,
  type Row,
} from './source';
import { locate } from './places';
import type { Lookup, Series } from './types';

function observations(series: Series, note?: string) {
  const items = series.points
    .slice(-24)
    .reverse()
    .map((p) =>
      record(
        series.source,
        series.name,
        series.url,
        { Observation: number(p.value, 5), Unit: series.unit },
        { id: p.time, date: p.time, dateLabel: 'Observation' },
      ),
    );
  return { ...result(items, note), series };
}

const secHeaders = {
  'User-Agent': 'EverestQ Qknows support@everestqai.com',
};
const fdaDate = (s: string) =>
  s?.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
const isoDay = (s: unknown) =>
  typeof s === 'string' ? s.split('T')[0] : undefined;

const fredBenchmarks: Record<string, [string, string, string]> = {
  FEDFUNDS: ['Federal Funds Effective Rate', '%', 'Federal Reserve via FRED'],
  DGS10: ['10-Year US Treasury Constant Maturity', '%', 'US Treasury via FRED'],
  T10Y2Y: [
    '10-Year minus 2-Year Treasury Spread',
    'percentage points',
    'Federal Reserve via FRED',
  ],
  CPIAUCSL: [
    'US Consumer Price Index (All Urban)',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  PCEPI: [
    'Personal Consumption Expenditures Price Index',
    'Index 2017=100',
    'US BEA via FRED',
  ],
  UNRATE: ['US Unemployment Rate', '%', 'US BLS via FRED'],
  CUSR0000SAF11: [
    'US CPI · Food at Home (Groceries)',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  CUSR0000SEFV: [
    'US CPI · Food Away from Home',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  CUSR0000SAA: ['US CPI · Apparel', 'Index 1982-84=100', 'US BLS via FRED'],
  CUSR0000SEEE01: [
    'US CPI · Computers & Smart Home Devices',
    'Index Dec 2007=100',
    'US BLS via FRED',
  ],
  CUSR0000SETA02: [
    'US CPI · Used Cars & Trucks',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  CUSR0000SETB01: [
    'US CPI · Gasoline (All Types)',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  CUSR0000SAF111: [
    'US CPI · Cereals & Bakery Products',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  CUSR0000SAF112: [
    'US CPI · Meats, Poultry, Fish & Eggs',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  CUSR0000SEFJ: [
    'US CPI · Dairy & Related Products',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  CUSR0000SAF113: [
    'US CPI · Fruits & Vegetables',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  MSPUS: [
    'US Median Sales Price of Houses Sold',
    'USD',
    'US Census & HUD via FRED',
  ],
  HOUST: [
    'US New Privately-Owned Housing Starts',
    'Thousands of units (SAAR)',
    'US Census via FRED',
  ],
  MSACSR: [
    'Monthly Supply of New Houses in the US',
    'Months of supply',
    'US Census & HUD via FRED',
  ],
  ACTLISCOUUS: [
    'US Active Residential Listing Count',
    'Listings',
    'Realtor.com via FRED',
  ],
  CUSR0000SEHA: [
    'US CPI · Rent of Primary Residence',
    'Index 1982-84=100',
    'US BLS via FRED',
  ],
  CES0500000003: [
    'US Average Hourly Earnings (All Private)',
    'USD per hour',
    'US BLS via FRED',
  ],
  JTSJOL: [
    'US Job Openings (JOLTS Total Nonfarm)',
    'Thousands',
    'US BLS via FRED',
  ],
  CIVPART: [
    'US Labor Force Participation Rate',
    '%',
    'US BLS via FRED',
  ],
  ICSA: [
    'US Initial Weekly Jobless Claims',
    'Claims',
    'US Employment & Training Admin via FRED',
  ],
};

const fredHistory: Lookup = async ({ series, period }) => {
  const meta = fredBenchmarks[series];
  if (!meta) throw Error('Unsupported benchmark series.');
  const [name, unit, source] = meta;
  const url = 'https://fred.stlouisfed.org/series/' + series;
  const raw = await body(
    address('https://fred.stlouisfed.org/graph/fredgraph.csv', { id: series }),
  );
  const [header, ...lines] = raw.trim().split(/\r?\n/);
  if (header.split(',')[1] !== series) throw Error('Unexpected FRED series.');
  const start = new Date();
  start.setUTCFullYear(start.getUTCFullYear() - Number(period || '5'));
  const cutoff = start.toISOString().slice(0, 10);
  const points = lines.flatMap((line) => {
    const [time, v] = line.split(',');
    return time >= cutoff ? [{ time, value: num(v) }] : [];
  });
  return observations(chart(name, unit, source, url, points));
};

const wireFeeds: Record<string, [string, string]> = {
  npr: ['NPR News', 'https://feeds.npr.org/1001/rss.xml'],
  aljazeera: ['Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml'],
  dw: ['Deutsche Welle', 'https://rss.dw.com/xml/rss-en-all'],
};

const secConcepts: Record<string, { label: string; tags: string[]; unit: string; scale: number }> = {
  revenue: {
    label: 'Annual revenue',
    tags: [
      'RevenueFromContractWithCustomerExcludingAssessedTax',
      'Revenues',
      'SalesRevenueNet',
      'RevenueFromContractWithCustomerIncludingAssessedTax',
    ],
    unit: 'billion USD',
    scale: 1e9,
  },
  net_income: {
    label: 'Annual net income',
    tags: ['NetIncomeLoss', 'ProfitLoss'],
    unit: 'billion USD',
    scale: 1e9,
  },
  assets: {
    label: 'Total assets',
    tags: ['Assets'],
    unit: 'billion USD',
    scale: 1e9,
  },
  cash: {
    label: 'Cash & cash equivalents',
    tags: [
      'CashAndCashEquivalentsAtCarryingValue',
      'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents',
    ],
    unit: 'billion USD',
    scale: 1e9,
  },
  eps: {
    label: 'Diluted earnings per share',
    tags: ['EarningsPerShareDiluted'],
    unit: 'USD per share',
    scale: 1,
  },
};

async function secTickerMap(): Promise<Map<string, { cik: string; ticker: string; title: string }>> {
  const cached = await longCache('sec-company-tickers', () =>
    json('https://www.sec.gov/files/company_tickers.json', {
      headers: secHeaders,
    }),
  );
  const map = new Map<string, { cik: string; ticker: string; title: string }>();
  for (const row of Object.values(cached.value || {}) as Row[]) {
    if (!row?.ticker || !row?.cik_str) continue;
    const ticker = String(row.ticker).toUpperCase();
    map.set(ticker, {
      cik: String(row.cik_str).padStart(10, '0'),
      ticker,
      title: String(row.title || ticker),
    });
  }
  return map;
}

const agroMetrics: Record<string, { label: string; unit: string }> = {
  et0_fao_evapotranspiration: {
    label: 'FAO Evapotranspiration (ET₀)',
    unit: 'mm',
  },
  precipitation_sum: { label: 'Daily precipitation', unit: 'mm' },
  shortwave_radiation_sum: { label: 'Solar radiation sum', unit: 'MJ/m²' },
  temperature_2m_max: { label: 'Daily max temperature', unit: '°C' },
};

const uvMetrics: Record<string, { label: string; unit: string }> = {
  uv_index_max: { label: 'Peak UV index', unit: 'UV index' },
  precipitation_sum: { label: 'Daily precipitation', unit: 'mm' },
  wind_speed_10m_max: { label: 'Peak wind speed (10m)', unit: 'km/h' },
  temperature_2m_max: { label: 'Daily high temperature', unit: '°C' },
};

export const deepTools: Record<string, Lookup> = {
  async 'adverse-events'({ q }) {
    const drug = q.replace(/[^\p{L}\p{N} -]/gu, ' ').trim();
    const api = 'https://api.fda.gov/drug/event.json';
    const search = `patient.drug.medicinalproduct:"${drug}"`;
    const queryUrl = address(api, {
      search,
      count: 'patient.reaction.reactionmeddrapt.exact',
      limit: 25,
    });
    let data;
    try {
      data = await json(queryUrl);
    } catch (e) {
      if (e instanceof Error && e.message === 'Source HTTP 404')
        return result([], 'No FAERS adverse-event reports matched this medicine name.');
      throw e;
    }
    const items = rows(data.results);
    const total = items.reduce((s, r) => s + (num(r.count) || 0), 0);
    return result(
      items.map((r, i) => {
        const count = num(r.count) || 0;
        const share = total > 0 ? ((count / total) * 100).toFixed(1) + '%' : undefined;
        return record(
          'US FDA FAERS',
          r.term,
          address(api, {
            search: `${search} AND patient.reaction.reactionmeddrapt.exact:"${r.term}"`,
            limit: 5,
          }),
          {
            Medicine: drug,
            'Reported cases': number(count, 0),
            'Share of top reactions': share,
            Rank: '#' + (i + 1),
          },
          {
            id: drug.toLowerCase() + ':' + r.term,
            date: data.meta?.last_updated,
            dateLabel: 'FAERS updated',
            description:
              'Voluntary adverse-event reports submitted to FDA. A report does not establish causation or incidence rate.',
          },
        );
      }),
      'FAERS counts reflect submitted reports for "' + drug + '", not confirmed clinical incidence.',
    );
  },

  async 'device-recalls'({ risk, q }) {
    const api = 'https://api.fda.gov/device/enforcement.json';
    const phrase = q.replace(/[^\p{L}\p{N} -]/gu, ' ').trim();
    const search = [
      risk !== 'all' && 'classification:"' + risk + '"',
      phrase &&
        '(product_description:"' + phrase + '" OR recalling_firm:"' + phrase + '")',
    ]
      .filter(Boolean)
      .join(' AND ');
    let data;
    try {
      data = await json(
        address(api, { search, sort: 'report_date:desc', limit: 24 }),
      );
    } catch (e) {
      if (e instanceof Error && e.message === 'Source HTTP 404' && search)
        return result([]);
      throw e;
    }
    return result(
      rows(data.results).map((p) =>
        record(
          'US FDA',
          p.product_description,
          address(api, { search: 'recall_number:"' + p.recall_number + '"' }),
          {
            'Recall number': p.recall_number,
            Classification: p.classification,
            Status: p.status,
            'Reporting firm': p.recalling_firm,
            'Recall initiated': fdaDate(p.recall_initiation_date),
            Distribution: p.distribution_pattern,
            Quantity: p.product_quantity,
          },
          {
            id: p.recall_number,
            date: fdaDate(p.report_date),
            dateLabel: 'Report date',
            description: p.reason_for_recall,
          },
        ),
      ),
    );
  },

  async 'known-exploits'({ ransomware, q }) {
    const d = await json(
      'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json',
    );
    const list = rows(d.vulnerabilities)
      .filter(
        (v) =>
          (ransomware === 'all' ||
            (ransomware === 'known' && v.knownRansomwareCampaignUse === 'Known')) &&
          words(
            q,
            v.cveID,
            v.vendorProject,
            v.product,
            v.vulnerabilityName,
            v.shortDescription,
          ),
      )
      .sort((a, b) => String(b.dateAdded).localeCompare(String(a.dateAdded)))
      .slice(0, 30);
    return result(
      list.map((v) =>
        record(
          'US CISA KEV',
          `${v.cveID} · ${v.vendorProject} ${v.product}`,
          'https://nvd.nist.gov/vuln/detail/' + encodeURIComponent(v.cveID),
          {
            CVE: v.cveID,
            Vendor: v.vendorProject,
            Product: v.product,
            'Required action': v.requiredAction,
            'Remediation due': v.dueDate,
            'Ransomware use': v.knownRansomwareCampaignUse,
            CWE: Array.isArray(v.cwes) ? v.cwes.join(' · ') : undefined,
          },
          {
            id: v.cveID,
            date: v.dateAdded,
            dateLabel: 'Added to KEV',
            description: v.shortDescription || v.vulnerabilityName,
            links: [
              {
                name: 'CISA KEV catalogue',
                url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
              },
            ],
          },
        ),
      ),
      d.catalogVersion
        ? `CISA KEV catalogue version ${d.catalogVersion} (${number(num(d.count) || list.length, 0)} total exploited CVEs).`
        : undefined,
    );
  },

  async 'ai-datasets'({ q, sort }) {
    const d = await json(
      address('https://huggingface.co/api/datasets', {
        search: q,
        sort,
        direction: -1,
        limit: 24,
      }),
    );
    return result(
      rows(d).map((ds) => {
        const tags = Array.isArray(ds.tags) ? (ds.tags as string[]) : [];
        const license = tags
          .find((t) => t.startsWith('license:'))
          ?.replace('license:', '');
        const tasks = tags
          .filter((t) => t.startsWith('task_categories:'))
          .map((t) => t.replace('task_categories:', ''))
          .slice(0, 3)
          .join(' · ');
        const langs = tags
          .filter((t) => t.startsWith('language:'))
          .map((t) => t.replace('language:', ''))
          .slice(0, 4)
          .join(' · ');
        return record(
          'Hugging Face',
          ds.id,
          'https://huggingface.co/datasets/' + ds.id,
          {
            Author: ds.author || String(ds.id).split('/')[0],
            Downloads: num(ds.downloads) !== null ? number(num(ds.downloads)!, 0) : undefined,
            Likes: num(ds.likes) !== null ? number(num(ds.likes)!, 0) : undefined,
            Tasks: tasks,
            Languages: langs,
            License: license,
            Gated: ds.gated ? 'Gated access' : 'Open',
          },
          {
            id: ds.id,
            date: isoDay(ds.lastModified || ds.createdAt),
            dateLabel: 'Updated',
            description: plain(ds.description, 450),
          },
        );
      }),
    );
  },

  async preprints({ q, category, sort }) {
    const cleanQ = q.replace(/["<>]/g, ' ').trim();
    const parts = [
      category !== 'all' && `cat:${category}`,
      cleanQ && `all:${cleanQ}`,
    ].filter(Boolean);
    const searchQuery = parts.join(' AND ') || 'cat:cs.AI';
    const d = await doc(
      address('https://export.arxiv.org/api/query', {
        search_query: searchQuery,
        sortBy: sort === 'recent' ? 'submittedDate' : 'relevance',
        sortOrder: 'descending',
        max_results: 24,
      }),
      true,
    );
    const entries = Array.from(d.getElementsByTagName('entry'));
    return result(
      entries.map((entry) => {
        const tag = (k: string) =>
          entry.getElementsByTagName(k)[0]?.textContent?.trim() || '';
        const idUrl = tag('id');
        const arxivId = idUrl.split('/abs/').pop() || idUrl;
        const authors = Array.from(entry.getElementsByTagName('author'))
          .map((a) => a.getElementsByTagName('name')[0]?.textContent?.trim())
          .filter(Boolean) as string[];
        const cats = Array.from(entry.getElementsByTagName('category'))
          .map((c) => c.getAttribute('term'))
          .filter(Boolean)
          .slice(0, 4)
          .join(' · ');
        const pdfLink = Array.from(entry.getElementsByTagName('link'))
          .find((l) => l.getAttribute('title') === 'pdf')
          ?.getAttribute('href');
        const published = isoDay(tag('published'));
        const updated = isoDay(tag('updated'));
        return record(
          'arXiv',
          tag('title'),
          idUrl,
          {
            'arXiv ID': arxivId,
            Authors: authors.slice(0, 5).join(', ') + (authors.length > 5 ? ' et al.' : ''),
            Categories: cats,
            Updated: updated,
          },
          {
            id: arxivId,
            date: published,
            dateLabel: 'Submitted',
            description: tag('summary'),
            links: pdfLink ? [{ name: 'Download PDF', url: pdfLink }] : undefined,
            citation: {
              doi: '10.48550/arXiv.' + arxivId.replace(/v\d+$/, ''),
              authors: authors.slice(0, 12),
              year: published?.slice(0, 4),
              journal: 'arXiv preprint ' + arxivId,
            },
          },
        );
      }),
    );
  },

  async 'executive-orders'({ kind, q }) {
    const d = await json(
      address('https://www.federalregister.gov/api/v1/documents.json', {
        'conditions[presidential_document_type][]': kind,
        'conditions[term]': q || undefined,
        per_page: 24,
        order: 'newest',
      }),
    );
    return result(
      rows(d.results).map((item) =>
        record(
          'US Federal Register',
          item.title,
          item.html_url,
          {
            'Document type': item.subtype || item.type,
            'Executive order': item.executive_order_number
              ? 'EO ' + item.executive_order_number
              : undefined,
            'Document number': item.document_number,
            Citation: item.citation,
            'Signing date': item.signing_date,
          },
          {
            id: item.document_number,
            date: item.publication_date,
            dateLabel: 'Published',
            description: item.abstract,
            links: item.pdf_url
              ? [{ name: 'Official PDF', url: item.pdf_url }]
              : undefined,
          },
        ),
      ),
    );
  },

  async 'uk-legislation'({ type, q }) {
    const d = await doc(`https://www.legislation.gov.uk/${type}/data.feed`, true);
    const entries = Array.from(d.getElementsByTagName('entry'));
    return result(
      entries
        .map((e) => {
          const title = e.getElementsByTagName('title')[0]?.textContent || '';
          const summary = e.getElementsByTagName('summary')[0]?.textContent || '';
          const updated = isoDay(e.getElementsByTagName('updated')[0]?.textContent);
          const id = e.getElementsByTagName('id')[0]?.textContent || '';
          const link =
            Array.from(e.getElementsByTagName('link'))
              .find((l) => !l.getAttribute('rel') || l.getAttribute('rel') === 'alternate')
              ?.getAttribute('href') || id;
          return record(
            'legislation.gov.uk',
            title,
            link,
            {
              Series: type === 'ukpga' ? 'UK Public General Acts' : 'UK Statutory Instruments',
              Identifier: id.replace('http://www.legislation.gov.uk/id/', ''),
            },
            {
              id,
              date: updated,
              dateLabel: 'Updated',
              description: summary,
            },
          );
        })
        .filter((p) => words(q, p.title, p.description)),
    );
  },

  async 'company-financials'({ ticker, metric }) {
    const clean = ticker.trim().toUpperCase();
    const spec = secConcepts[metric];
    if (!spec) throw Error('Choose a listed financial metric.');
    const tickers = await secTickerMap();
    const match = tickers.get(clean);
    if (!match)
      return result(
        [],
        `No US SEC reporting company matched ticker "${clean}". Try AAPL, MSFT, NVDA, AMZN, GOOGL, or JPM.`,
      );
    const factsUrl = `https://data.sec.gov/api/xbrl/companyfacts/CIK${match.cik}.json`;
    const d = await json(factsUrl, { headers: secHeaders });
    const gaap = d.facts?.['us-gaap'] || d.facts?.['ifrs-full'] || {};
    let chosenTag = '';
    let entries: Row[] = [];
    for (const tag of spec.tags) {
      const unitMap = gaap[tag]?.units;
      if (!unitMap) continue;
      const list = unitMap.USD || unitMap['USD/shares'] || Object.values(unitMap)[0];
      if (Array.isArray(list) && list.length) {
        chosenTag = tag;
        entries = list;
        break;
      }
    }
    if (!entries.length)
      return result(
        [],
        `${match.title} does not report a standard US-GAAP ${spec.label.toLowerCase()} XBRL series.`,
      );
    const annual = new Map<string, Row>();
    for (const e of entries) {
      if (!['10-K', '20-F', '40-F'].includes(String(e.form))) continue;
      if (e.fp && e.fp !== 'FY') continue;
      if (num(e.val) === null || !e.end) continue;
      const key = String(e.end).slice(0, 4);
      const prev = annual.get(key);
      if (!prev || String(e.filed) > String(prev.filed)) annual.set(key, e);
    }
    const sorted = [...annual.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-15);
    const edgarUrl = `https://www.sec.gov/edgar/browse/?CIK=${match.cik}`;
    const series = chart(
      `${match.title} (${match.ticker}) · ${spec.label}`,
      spec.unit,
      'US SEC EDGAR XBRL',
      edgarUrl,
      sorted.map(([yr, e]) => ({
        time: e.end || yr,
        value: Number(((num(e.val)! / spec.scale)).toFixed(spec.scale === 1 ? 2 : 3)),
      })),
    );
    return {
      ...result(
        sorted
          .slice()
          .reverse()
          .map(([, e]) =>
            record(
              'US SEC EDGAR XBRL',
              `${match.ticker} · ${spec.label} (FY ${String(e.end).slice(0, 4)})`,
              edgarUrl,
              {
                Company: match.title,
                Value:
                  spec.scale === 1
                    ? `$${number(num(e.val)!, 2)}`
                    : `$${number(num(e.val)! / spec.scale, 2)}B`,
                'Period end': e.end,
                Form: e.form,
                'XBRL tag': chosenTag,
                'Accession number': e.accn,
              },
              {
                id: `${match.cik}-${chosenTag}-${e.end}`,
                date: e.filed,
                dateLabel: 'Filed',
              },
            ),
          ),
        `Audited annual filings (10-K/20-F) for ${match.title} (CIK ${match.cik}).`,
      ),
      series,
    };
  },

  'macro-benchmarks': fredHistory,
  'consumer-prices': fredHistory,
  'food-prices': fredHistory,
  'housing-supply': fredHistory,
  'labor-market': fredHistory,

  async 'fx-history'({ base, target, days }) {
    if (base === target)
      return result([], 'Choose two different currencies to chart an exchange rate.');
    const end = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - Number(days) * 86400000)
      .toISOString()
      .slice(0, 10);
    const url = address(`https://api.frankfurter.dev/v1/${start}..${end}`, {
      base,
      symbols: target,
    });
    const d = await json(url);
    const rates = d.rates || {};
    const points = Object.entries(rates)
      .map(([day, obj]) => ({
        time: day,
        value: num((obj as Record<string, unknown>)[target]),
      }))
      .filter((p) => p.value !== null);
    return observations(
      chart(
        `${base} to ${target} reference rate`,
        `${target} per 1 ${base}`,
        'Frankfurter · European Central Bank',
        'https://frankfurter.dev/',
        points,
      ),
      'Daily European Central Bank reference rates (business days only).',
    );
  },

  async 'treasury-rates'({ security }) {
    const url =
      'https://fiscaldata.treasury.gov/datasets/average-interest-rates-treasury-securities/average-interest-rates-on-u-s-treasury-securities';
    const d = await json(
      address(
        'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates',
        {
          sort: '-record_date',
          'page[size]': 120,
          filter:
            security === 'all'
              ? undefined
              : `security_desc:eq:${security}`,
        },
      ),
    );
    const list = rows(d.data);
    const series =
      security !== 'all'
        ? chart(
            `US Treasury · ${security} avg interest rate`,
            '%',
            'US Treasury Fiscal Data',
            url,
            list.map((r) => ({
              time: r.record_date,
              value: num(r.avg_interest_rate_amt),
            })),
          )
        : undefined;
    return {
      ...result(
        list.slice(0, 30).map((r) =>
          record(
            'US Treasury Fiscal Data',
            `${r.security_desc} · ${r.avg_interest_rate_amt}%`,
            url,
            {
              Security: r.security_desc,
              Category: r.security_type_desc,
              'Average interest rate': r.avg_interest_rate_amt + '%',
            },
            {
              id: r.record_date + ':' + r.security_desc,
              date: r.record_date,
              dateLabel: 'Record date',
            },
          ),
        ),
      ),
      series,
    };
  },

  async 'global-wires'({ publisher, q }) {
    const [name, feedUrl] = wireFeeds[publisher];
    const d = await doc(feedUrl, true);
    const channel = d.querySelector('channel');
    if (!channel) throw Error('Invalid wire feed.');
    const items = Array.from(channel.querySelectorAll('item')).map((node) => {
      const tag = (k: string) =>
        node.getElementsByTagName(k)[0]?.textContent || '';
      const parsed = Date.parse(tag('pubDate'));
      const cats = Array.from(node.getElementsByTagName('category'))
        .map((c) => c.textContent?.trim())
        .filter(Boolean)
        .slice(0, 3)
        .join(' · ');
      return record(
        name,
        tag('title'),
        tag('link'),
        {
          Publisher: name,
          Topics: cats,
        },
        {
          description: tag('description'),
          date: Number.isFinite(parsed)
            ? new Date(parsed).toISOString()
            : undefined,
          dateLabel: 'Published',
        },
      );
    });
    return result(
      items
        .filter((p) => words(q, p.title, p.description))
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    );
  },

  async 'disaster-alerts'({ level, q }) {
    const d = await doc('https://www.gdacs.org/xml/rss.xml', true);
    const items = Array.from(d.querySelectorAll('item')).map((node) => {
      const tag = (k: string) =>
        node.getElementsByTagName(k)[0]?.textContent?.trim() || '';
      const alertLevel = tag('gdacs:alertlevel') || 'Info';
      const eventType = tag('gdacs:eventtype');
      const country = tag('gdacs:country');
      const severity = tag('gdacs:severity');
      const parsed = Date.parse(tag('pubDate'));
      return record(
        'GDACS · UN/EC',
        tag('title'),
        tag('link'),
        {
          'Alert level': alertLevel,
          'Hazard type': eventType,
          Country: country,
          Severity: severity,
        },
        {
          id: tag('guid') || tag('link'),
          description: tag('description'),
          date: Number.isFinite(parsed)
            ? new Date(parsed).toISOString()
            : undefined,
          dateLabel: 'Alert issued',
        },
      );
    });
    return result(
      items.filter(
        (p) =>
          (level === 'all' ||
            p.facts.find((f) => f.label === 'Alert level')?.value.toLowerCase() ===
              level) &&
          words(q, p.title, p.description, p.facts.map((f) => f.value).join(' ')),
      ),
    );
  },

  async 'public-holidays'({ country, year }) {
    const url = `https://date.nager.at/api/v3/PublicHolidays/${encodeURIComponent(year)}/${encodeURIComponent(country)}`;
    const d = await json(url).catch((e) => {
      if (e instanceof Error && e.message === 'Source HTTP 404') return null;
      throw e;
    });
    if (d === null)
      return result(
        [],
        `Public holiday records are not published by Nager.Date for country code "${country}" in ${year}.`,
      );
    return result(
      rows(d).map((h) =>
        record(
          'Nager.Date',
          h.name + (h.localName && h.localName !== h.name ? ` (${h.localName})` : ''),
          `https://date.nager.at/PublicHoliday/Country/${country}/${year}`,
          {
            Date: h.date,
            'Local name': h.localName,
            Scope: h.global ? 'Nationwide' : 'Regional',
            Regions: Array.isArray(h.counties) ? h.counties.slice(0, 6).join(', ') : undefined,
            Types: Array.isArray(h.types) ? h.types.join(' · ') : undefined,
          },
          {
            id: `${country}-${h.date}-${h.name}`,
            date: h.date,
            dateLabel: 'Holiday date',
          },
        ),
      ),
    );
  },

  async formula1({ board }) {
    const base = 'https://api.jolpi.ca/ergast/f1/current';
    if (board === 'drivers') {
      const d = await json(base + '/driverstandings.json');
      const list =
        d.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings || [];
      const season = d.MRData?.StandingsTable?.season;
      const round = d.MRData?.StandingsTable?.StandingsLists?.[0]?.round;
      return result(
        rows(list).map((s) =>
          record(
            'Jolpica F1',
            `#${s.position} ${s.Driver?.givenName} ${s.Driver?.familyName}`,
            s.Driver?.url || 'https://www.formula1.com/en/results',
            {
              Points: s.points,
              Wins: s.wins,
              Constructor: s.Constructors?.map((c: Row) => c.name).join(' / '),
              Nationality: s.Driver?.nationality,
              Number: s.Driver?.permanentNumber,
              Season: season && round ? `${season} · Round ${round}` : season,
            },
            { id: `f1-driver-${season}-${s.Driver?.driverId}` },
          ),
        ),
      );
    }
    if (board === 'constructors') {
      const d = await json(base + '/constructorstandings.json');
      const list =
        d.MRData?.StandingsTable?.StandingsLists?.[0]?.ConstructorStandings || [];
      const season = d.MRData?.StandingsTable?.season;
      const round = d.MRData?.StandingsTable?.StandingsLists?.[0]?.round;
      return result(
        rows(list).map((s) =>
          record(
            'Jolpica F1',
            `#${s.position} ${s.Constructor?.name}`,
            s.Constructor?.url || 'https://www.formula1.com/en/results',
            {
              Points: s.points,
              Wins: s.wins,
              Nationality: s.Constructor?.nationality,
              Season: season && round ? `${season} · Round ${round}` : season,
            },
            { id: `f1-constructor-${season}-${s.Constructor?.constructorId}` },
          ),
        ),
      );
    }
    const d = await json(base + '.json');
    const races = d.MRData?.RaceTable?.Races || [];
    return result(
      rows(races).map((r) =>
        record(
          'Jolpica F1',
          `Round ${r.round} · ${r.raceName}`,
          r.url || 'https://www.formula1.com/en/racing',
          {
            Circuit: r.Circuit?.circuitName,
            Location: [r.Circuit?.Location?.locality, r.Circuit?.Location?.country]
              .filter(Boolean)
              .join(', '),
            'Race time (UTC)': r.time ? r.time.replace('Z', ' UTC') : undefined,
          },
          {
            id: `f1-race-${r.season}-${r.round}`,
            date: r.date,
            dateLabel: 'Race date',
          },
        ),
      ),
    );
  },

  async 'weather-alerts'({ severity, area }) {
    const d = await json(
      address('https://api.weather.gov/alerts/active', {
        severity: severity === 'all' ? undefined : severity,
        area: area || undefined,
      }),
      { headers: { Accept: 'application/geo+json', 'User-Agent': secHeaders['User-Agent'] } },
    );
    const features = rows(d.features).slice(0, 30);
    return result(
      features.map((f) => {
        const p = f.properties || {};
        return record(
          'US National Weather Service',
          p.headline || p.event,
          p['@id'] || 'https://alerts.weather.gov/',
          {
            Event: p.event,
            Severity: p.severity,
            Urgency: p.urgency,
            Certainty: p.certainty,
            Areas: p.areaDesc,
            Expires: isoDay(p.expires),
            Office: p.senderName,
          },
          {
            id: p.id || f.id,
            date: p.sent,
            dateLabel: 'Alert issued',
            description: plain(p.instruction || p.description, 650),
          },
        );
      }),
      !features.length
        ? 'No active US National Weather Service alerts matched your filter.'
        : undefined,
    );
  },

  async 'uv-extremes'({ place, region, measure }) {
    const city = await locate(place, region);
    if (!city) return result([], 'No location matched this city and country.');
    const spec = uvMetrics[measure] || uvMetrics.uv_index_max;
    const url = address('https://api.open-meteo.com/v1/forecast', {
      latitude: city.lat,
      longitude: city.lon,
      daily:
        'uv_index_max,precipitation_sum,wind_speed_10m_max,temperature_2m_max,temperature_2m_min',
      forecast_days: 7,
      timezone: 'GMT',
    });
    const d = await json(url);
    const daily = d.daily;
    if (!Array.isArray(daily?.time)) throw Error('Missing daily weather extremes.');
    const points = (daily.time as string[]).map((day, i) => ({
      time: day,
      value: num(daily[measure]?.[i]),
      i,
    }));
    return {
      ...result(
        points.map(({ time, i }) =>
          record(
            'Open-Meteo',
            `${city.name} · ${time}`,
            url,
            {
              'Peak UV index': daily.uv_index_max?.[i],
              'Max / Min temp (°C)': `${daily.temperature_2m_max?.[i]}° / ${daily.temperature_2m_min?.[i]}°`,
              'Precipitation (mm)': daily.precipitation_sum?.[i],
              'Max wind (km/h)': daily.wind_speed_10m_max?.[i],
            },
            { id: `${city.name}-${time}`, date: time, dateLabel: 'Forecast day' },
          ),
        ),
      ),
      series: chart(
        `${city.name} · ${spec.label}`,
        spec.unit,
        'Open-Meteo',
        url,
        points,
      ),
    };
  },

  async 'marine-forecast'({ place, region }) {
    const city = await locate(place, region);
    if (!city) return result([], 'No coastal location matched this search.');
    const url = address('https://marine-api.open-meteo.com/v1/marine', {
      latitude: city.lat,
      longitude: city.lon,
      hourly: 'wave_height,wave_period,swell_wave_height',
      forecast_days: 3,
      timezone: 'GMT',
    });
    const d = await json(url);
    const h = d.hourly;
    if (!Array.isArray(h?.time)) throw Error('Missing marine forecast.');
    const hour = new Date().toISOString().slice(0, 13);
    const points = (h.time as string[])
      .map((t, i) => ({ time: t + 'Z', value: num(h.wave_height?.[i]), i }))
      .filter((p) => p.time.slice(0, 13) >= hour && p.value !== null);
    if (!points.length)
      return result(
        [],
        `No open-water marine forecast grid is available at ${city.name}. Try a coastal city or port such as Mumbai, Sydney, Lisbon, or Miami.`,
      );
    return {
      ...result(
        points.slice(0, 36).map(({ time, i }) =>
          record(
            'Open-Meteo Marine',
            `${city.name} · Wave ${h.wave_height[i]} m`,
            url,
            {
              'Wave height (m)': h.wave_height[i],
              'Swell height (m)': h.swell_wave_height?.[i],
              'Wave period (s)': h.wave_period?.[i],
              Coordinates: `${d.latitude}, ${d.longitude}`,
            },
            { id: time, date: time, dateLabel: 'Forecast hour (UTC)' },
          ),
        ),
      ),
      series: chart(
        `${city.name} · Significant wave height`,
        'm',
        'Open-Meteo Marine',
        url,
        points,
      ),
    };
  },

  async 'flood-warnings'({ severity, q }) {
    const d = await json(
      address('https://environment.data.gov.uk/flood-monitoring/id/floods', {
        'min-severity': severity === 'all' ? undefined : severity,
      }),
    );
    const items = rows(d.items)
      .filter((f) =>
        words(q, f.description, f.eaAreaName, f.message, f.floodArea?.riverOrSea),
      )
      .sort((a, b) => (num(a.severityLevel) || 9) - (num(b.severityLevel) || 9))
      .slice(0, 30);
    return result(
      items.map((f) =>
        record(
          'UK Environment Agency',
          f.description || f.eaAreaName,
          'https://check-for-flooding.service.gov.uk/target-area/' +
            encodeURIComponent(f.floodAreaID || ''),
          {
            Severity: f.severity,
            'Severity level': f.severityLevel,
            Region: f.eaAreaName,
            'River or coast': f.floodArea?.riverOrSea,
            County: f.floodArea?.county,
          },
          {
            id: f.floodAreaID || f['@id'],
            date: f.timeSeverityChanged || f.timeMessageChanged,
            dateLabel: 'Updated',
            description: plain(f.message, 650),
          },
        ),
      ),
      !items.length ? 'No active flood warnings matched this filter.' : undefined,
    );
  },

  async 'agro-weather'({ place, region, measure }) {
    const city = await locate(place, region);
    if (!city) return result([], 'No farming region or city matched this search.');
    const spec = agroMetrics[measure] || agroMetrics.et0_fao_evapotranspiration;
    const url = address('https://api.open-meteo.com/v1/forecast', {
      latitude: city.lat,
      longitude: city.lon,
      daily:
        'et0_fao_evapotranspiration,precipitation_sum,shortwave_radiation_sum,temperature_2m_max,temperature_2m_min',
      hourly: 'soil_moisture_0_to_1cm,soil_temperature_0cm',
      forecast_days: 7,
      timezone: 'GMT',
    });
    const d = await json(url);
    const daily = d.daily;
    if (!Array.isArray(daily?.time)) throw Error('Missing agro weather forecast.');
    const h = d.hourly || {};
    const points = (daily.time as string[]).map((day, i) => ({
      time: day,
      value: num(daily[measure]?.[i]),
      i,
    }));
    return {
      ...result(
        points.map(({ time, i }) => {
          const noon = i * 24 + 12;
          return record(
            'Open-Meteo Agro',
            `${city.name} · ${time}`,
            url,
            {
              'FAO ET₀ (mm)': daily.et0_fao_evapotranspiration?.[i],
              'Rainfall (mm)': daily.precipitation_sum?.[i],
              'Solar radiation (MJ/m²)': daily.shortwave_radiation_sum?.[i],
              'Max / Min temp (°C)': `${daily.temperature_2m_max?.[i]}° / ${daily.temperature_2m_min?.[i]}°`,
              'Surface soil moisture (m³/m³)': h.soil_moisture_0_to_1cm?.[noon],
              'Surface soil temp (°C)': h.soil_temperature_0cm?.[noon],
            },
            { id: `agro-${city.name}-${time}`, date: time, dateLabel: 'Forecast day' },
          );
        }),
      ),
      series: chart(
        `${city.name} · ${spec.label}`,
        spec.unit,
        'Open-Meteo Agro',
        url,
        points,
      ),
    };
  },

  async 'carbon-intensity'() {
    const url = 'https://api.carbonintensity.org.uk/intensity/date';
    const d = await json(url);
    const list = rows(d.data);
    const points = list.map((slot) => ({
      time: slot.from,
      value: num(slot.intensity?.actual ?? slot.intensity?.forecast),
      slot,
    }));
    return {
      ...result(
        points
          .slice()
          .reverse()
          .slice(0, 32)
          .map(({ slot }) =>
            record(
              'NESO Carbon Intensity API',
              `GB Grid · ${slot.intensity?.actual ?? slot.intensity?.forecast} gCO₂/kWh (${slot.intensity?.index})`,
              'https://carbonintensity.org.uk/',
              {
                'Actual (gCO₂/kWh)': slot.intensity?.actual,
                'Forecast (gCO₂/kWh)': slot.intensity?.forecast,
                'Intensity level': slot.intensity?.index,
                Window: `${slot.from} → ${slot.to}`,
              },
              {
                id: slot.from,
                date: slot.from,
                dateLabel: 'Half-hour slot (UTC)',
              },
            ),
          ),
      ),
      series: chart(
        'Great Britain grid carbon intensity',
        'gCO₂/kWh',
        'NESO Carbon Intensity API',
        'https://carbonintensity.org.uk/',
        points.map((p) => ({ time: p.time, value: p.value })),
      ),
    };
  },

  async 'eu-power-mix'({ country }) {
    const url = address('https://api.energy-charts.info/public_power', {
      country,
    });
    const d = await json(url);
    const times = rows(d.unix_seconds);
    const types = rows(d.production_types);
    const latestIdx = times.length - 1;
    const latestTime = new Date(Number(times[latestIdx]) * 1000).toISOString();
    const renew = types.find((t) =>
      String(t.name).toLowerCase().includes('renewable share of load'),
    );
    const series = renew
      ? chart(
          `${country.toUpperCase()} · Renewable share of electricity load`,
          '%',
          'Fraunhofer ISE · Energy-Charts',
          'https://www.energy-charts.info/',
          times.map((sec, i) => ({
            time: new Date(Number(sec) * 1000).toISOString(),
            value: num(renew.data?.[i]),
          })),
        )
      : undefined;
    const breakdown = types
      .filter((t) => {
        const v = num(t.data?.[latestIdx]);
        return (
          v !== null &&
          v > 0 &&
          !String(t.name).toLowerCase().includes('share') &&
          !String(t.name).toLowerCase().includes('load')
        );
      })
      .sort(
        (a, b) =>
          (num(b.data?.[latestIdx]) || 0) - (num(a.data?.[latestIdx]) || 0),
      );
    const totalMw = breakdown.reduce(
      (s, t) => s + (num(t.data?.[latestIdx]) || 0),
      0,
    );
    return {
      ...result(
        breakdown.map((t) => {
          const mw = num(t.data?.[latestIdx]) || 0;
          return record(
            'Fraunhofer ISE · Energy-Charts',
            `${t.name} · ${number(mw, 1)} MW`,
            'https://www.energy-charts.info/',
            {
              'Power source': t.name,
              Output: `${number(mw, 1)} MW`,
              'Share of generation':
                totalMw > 0 ? `${((mw / totalMw) * 100).toFixed(1)}%` : undefined,
              Market: country.toUpperCase(),
            },
            {
              id: `${country}-${t.name}-${latestTime}`,
              date: latestTime,
              dateLabel: 'Interval (UTC)',
            },
          );
        }),
      ),
      series,
    };
  },

  async 'safety-ratings'({ year, make, model }) {
    const base = `https://api.nhtsa.gov/SafetyRatings/modelyear/${encodeURIComponent(year)}/make/${encodeURIComponent(make)}/model/${encodeURIComponent(model)}`;
    const list = await json(address(base, { format: 'json' }));
    const vehicles = rows(list.Results).slice(0, 6);
    if (!vehicles.length)
      return result(
        [],
        `No NHTSA 5-Star NCAP safety ratings found for ${year} ${make} ${model}.`,
      );
    const details = await Promise.all(
      vehicles.map((v) =>
        json(
          `https://api.nhtsa.gov/SafetyRatings/VehicleId/${encodeURIComponent(v.VehicleId)}?format=json`,
        )
          .then((r) => r.Results?.[0])
          .catch(() => null),
      ),
    );
    return result(
      details.filter(Boolean).map((v) =>
        record(
          'US NHTSA NCAP',
          v.VehicleDescription,
          `https://www.nhtsa.gov/vehicle/${encodeURIComponent(year)}/${encodeURIComponent(make)}/${encodeURIComponent(model)}`,
          {
            'Overall rating': v.OverallRating ? `${v.OverallRating} / 5 stars` : 'Not rated',
            'Frontal crash': v.OverallFrontCrashRating,
            'Side crash': v.OverallSideCrashRating,
            Rollover: v.RolloverRating,
            'Rollover risk':
              v.RolloverPossibility !== undefined
                ? `${(Number(v.RolloverPossibility) * 100).toFixed(1)}%`
                : undefined,
            'Complaints filed': v.ComplaintsCount,
            'Recall campaigns': v.RecallsCount,
            Investigations: v.InvestigationCount,
          },
          {
            id: String(v.VehicleId),
            image: v.VehiclePicture,
          },
        ),
      ),
    );
  },

  async 'vin-decoder'({ vin }) {
    const clean = vin.trim().toUpperCase();
    const url = `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(clean)}?format=json`;
    const d = await json(url);
    const v = d.Results?.[0];
    if (!v || !v.Make)
      return result(
        [],
        `NHTSA vPIC could not decode VIN "${clean}". Check all 17 characters (no I, O, or Q).`,
      );
    return result([
      record(
        'US NHTSA vPIC',
        [v.ModelYear, v.Make, v.Model, v.Trim].filter(Boolean).join(' '),
        `https://vpic.nhtsa.dot.gov/decoder/Decoder?VIN=${encodeURIComponent(clean)}`,
        {
          VIN: clean,
          Manufacturer: v.Manufacturer,
          'Body class': v.BodyClass,
          'Vehicle type': v.VehicleType,
          'Drive type': v.DriveType,
          'Primary fuel': v.FuelTypePrimary,
          Electrification: v.ElectrificationLevel,
          Engine: [
            v.EngineCylinders && v.EngineCylinders + ' cyl',
            v.DisplacementL && v.DisplacementL + ' L',
            v.EngineHP && v.EngineHP + ' HP',
          ]
            .filter(Boolean)
            .join(' · '),
          Transmission: v.TransmissionStyle,
          'Assembly plant': [v.PlantCity, v.PlantState, v.PlantCountry]
            .filter(Boolean)
            .join(', '),
          'GVWR class': v.GVWR,
          'Safety tech': [
            v.ForwardCollisionWarning && 'FCW: ' + v.ForwardCollisionWarning,
            v.LaneDepartureWarning && 'LDW: ' + v.LaneDepartureWarning,
            v.BlindSpotMon && 'BSM: ' + v.BlindSpotMon,
          ]
            .filter(Boolean)
            .join(' · '),
        },
        {
          id: clean,
          description: v.ErrorText || undefined,
        },
      ),
    ]);
  },

  async 'space-weather'() {
    const [kpRaw, alertsRaw] = await Promise.all([
      json('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'),
      json('https://services.swpc.noaa.gov/products/alerts.json').catch(() => []),
    ]);
    const kpRows = rows(kpRaw);
    const points = kpRows
      .slice(Array.isArray(kpRows[0]) ? 1 : 0)
      .map((r) =>
        Array.isArray(r)
          ? { time: String(r[0]), value: num(r[1]) }
          : { time: String(r.time_tag), value: num(r.Kp) },
      )
      .filter((p) => p.value !== null)
      .slice(-48);
    const alerts = rows(alertsRaw).slice(0, 20);
    return {
      ...result(
        alerts.map((a) => {
          const lines = String(a.message || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
          const headline =
            lines.find((l) => /^(ALERT|WARNING|WATCH|SUMMARY):/i.test(l)) ||
            a.product_id;
          return record(
            'NOAA Space Weather Prediction Center',
            headline,
            'https://www.swpc.noaa.gov/products/alerts-watches-and-warnings',
            {
              'Product ID': a.product_id,
              'NOAA scale':
                String(a.message || '').match(/NOAA Scale:\s*([^\r\n]+)/i)?.[1],
            },
            {
              id: `${a.product_id}-${a.issue_datetime}`,
              date: a.issue_datetime,
              dateLabel: 'Issued (UTC)',
              description: plain(a.message, 650),
            },
          );
        }),
        'Planetary Kp ≥ 5 indicates a G1+ geomagnetic storm (elevated aurora visibility and HF/GNSS effects).',
      ),
      series: chart(
        'Planetary Kp geomagnetic index (3-hour)',
        'Kp',
        'NOAA Space Weather Prediction Center',
        'https://www.swpc.noaa.gov/products/planetary-k-index',
        points,
      ),
    };
  },

  async 'space-events'({ q }) {
    const d = await json(
      address('https://ll.thespacedevs.com/2.2.0/event/upcoming/', {
        limit: 24,
        search: q || undefined,
      }),
    );
    return result(
      rows(d.results).map((ev) =>
        record(
          'The Space Devs · Launch Library',
          ev.name,
          ev.url || ev.news_url || 'https://thespacedevs.com/',
          {
            Type: ev.type?.name,
            Location: ev.location,
            Webcast: ev.webcast_live ? 'Live now' : ev.video_url ? 'Scheduled' : undefined,
          },
          {
            id: String(ev.id),
            date: ev.date,
            dateLabel: 'Scheduled (UTC)',
            description: ev.description,
            image: ev.feature_image,
            links: [
              ev.video_url && { name: 'Watch webcast', url: ev.video_url },
              ev.news_url && { name: 'Mission update', url: ev.news_url },
            ].filter(Boolean) as { name: string; url: string }[],
          },
        ),
      ),
    );
  },

  async 'vuln-scanner'({ ecosystem, pkg }) {
    const name = pkg.trim();
    const d = await json('https://api.osv.dev/v1/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ package: { name, ecosystem } }),
    });
    const vulns = Array.isArray(d.vulns) ? (d.vulns as Row[]) : [];
    if (!vulns.length)
      return result(
        [],
        `No known vulnerabilities found in OSV.dev for ${ecosystem} package "${name}".`,
      );
    return result(
      vulns
        .sort((a, b) =>
          String(b.modified || b.published).localeCompare(
            String(a.modified || a.published),
          ),
        )
        .slice(0, 30)
        .map((v) => {
          const fixes = (v.affected || [])
            .flatMap((a: Row) => a.ranges || [])
            .flatMap((r: Row) => r.events || [])
            .map((e: Row) => e.fixed)
            .filter(Boolean);
          const aliases = Array.isArray(v.aliases) ? v.aliases.join(' · ') : undefined;
          const severity =
            v.database_specific?.severity ||
            v.severity?.[0]?.score;
          return record(
            'OSV.dev · OpenSSF',
            `${v.id} · ${v.summary || name}`,
            'https://osv.dev/vulnerability/' + encodeURIComponent(v.id),
            {
              Package: `${ecosystem} / ${name}`,
              Aliases: aliases,
              Severity: severity,
              'Fixed in': [...new Set(fixes)].slice(0, 4).join(', ') || 'See advisory',
            },
            {
              id: v.id,
              date: isoDay(v.published || v.modified),
              dateLabel: 'Published',
              description: plain(v.details || v.summary, 650),
            },
          );
        }),
    );
  },

  async 'rust-crates'({ q, sort }) {
    const d = await json(
      address('https://crates.io/api/v1/crates', {
        q,
        sort,
        per_page: 24,
      }),
    );
    return result(
      rows(d.crates).map((c) =>
        record(
          'crates.io',
          `${c.name} ${c.max_stable_version || c.newest_version || ''}`.trim(),
          'https://crates.io/crates/' + encodeURIComponent(c.name),
          {
            'Latest version': c.max_stable_version || c.newest_version,
            'Total downloads':
              num(c.downloads) !== null ? number(num(c.downloads)!, 0) : undefined,
            'Recent downloads':
              num(c.recent_downloads) !== null
                ? number(num(c.recent_downloads)!, 0)
                : undefined,
          },
          {
            id: c.id,
            date: isoDay(c.updated_at),
            dateLabel: 'Updated',
            description: c.description,
            links: [
              c.documentation && { name: 'Docs.rs', url: c.documentation },
              c.repository && { name: 'Repository', url: c.repository },
            ].filter(Boolean) as { name: string; url: string }[],
          },
        ),
      ),
    );
  },

  async podcasts({ q }) {
    const d = await json(
      address('https://itunes.apple.com/search', {
        term: q,
        media: 'podcast',
        limit: 24,
      }),
    );
    return result(
      rows(d.results).map((p) =>
        record(
          'Apple Podcasts',
          p.collectionName || p.trackName,
          p.collectionViewUrl || p.feedUrl,
          {
            Publisher: p.artistName,
            Genre: p.primaryGenreName,
            Episodes: p.trackCount,
            Country: p.country,
            Advisory: p.contentAdvisoryRating,
          },
          {
            id: String(p.collectionId),
            date: isoDay(p.releaseDate),
            dateLabel: 'Latest release',
            image: p.artworkUrl600 || p.artworkUrl100,
            links: p.feedUrl ? [{ name: 'RSS feed', url: p.feedUrl }] : undefined,
          },
        ),
      ),
    );
  },

  async artworks({ q }) {
    const d = await json(
      address('https://api.artic.edu/api/v1/artworks/search', {
        q,
        limit: 24,
        fields:
          'id,title,artist_display,date_display,medium_display,department_title,place_of_origin,image_id',
      }),
    );
    const iiif = d.config?.iiif_url || 'https://www.artic.edu/iiif/2';
    return result(
      rows(d.data).map((a) =>
        record(
          'Art Institute of Chicago',
          a.title,
          `https://www.artic.edu/artworks/${a.id}`,
          {
            Artist: a.artist_display,
            Date: a.date_display,
            Medium: a.medium_display,
            Department: a.department_title,
            Origin: a.place_of_origin,
          },
          {
            id: String(a.id),
            image: a.image_id ? `${iiif}/${a.image_id}/full/843,/0/default.jpg` : undefined,
          },
        ),
      ),
    );
  },

  async 'dish-recipes'({ q }) {
    const d = await json(
      address('https://www.themealdb.com/api/json/v1/1/search.php', { s: q }),
    );
    const meals = Array.isArray(d.meals) ? (d.meals as Row[]) : [];
    return result(
      meals.slice(0, 24).map((m) => {
        const ingredients: string[] = [];
        for (let i = 1; i <= 20; i++) {
          const ing = plain(m['strIngredient' + i]);
          const meas = plain(m['strMeasure' + i]);
          if (ing) ingredients.push([meas, ing].filter(Boolean).join(' '));
        }
        return record(
          'TheMealDB',
          m.strMeal,
          m.strSource || `https://www.themealdb.com/meal/${m.idMeal}`,
          {
            Category: m.strCategory,
            Cuisine: m.strArea,
            Tags: m.strTags,
            Ingredients: ingredients.slice(0, 12).join(', '),
          },
          {
            id: String(m.idMeal),
            description: plain(m.strInstructions, 720),
            image: m.strMealThumb,
            links: m.strYoutube
              ? [{ name: 'Watch recipe video', url: m.strYoutube }]
              : undefined,
          },
        );
      }),
      !meals.length ? `No dishes matched "${q}". Try curry, pasta, soup, or biryani.` : undefined,
    );
  },

  async 'remote-jobs'({ board, q }) {
    if (board === 'arbeitnow') {
      const d = await json('https://www.arbeitnow.com/api/job-board-api');
      return result(
        rows(d.data)
          .filter((j) =>
            words(q, j.title, j.company_name, j.location, (j.tags || []).join(' ')),
          )
          .slice(0, 30)
          .map((j) =>
            record(
              'Arbeitnow',
              `${j.title} · ${j.company_name}`,
              j.url,
              {
                Company: j.company_name,
                Location: j.location,
                Remote: j.remote ? 'Remote' : 'On-site / hybrid',
                Tags: Array.isArray(j.tags) ? j.tags.slice(0, 4).join(' · ') : undefined,
              },
              {
                id: j.slug,
                date:
                  num(j.created_at) !== null
                    ? new Date(num(j.created_at)! * 1000).toISOString().slice(0, 10)
                    : undefined,
                dateLabel: 'Posted',
                description: plain(j.description, 600),
              },
            ),
          ),
      );
    }
    const d = await json(
      address('https://remotive.com/api/remote-jobs', {
        search: q || undefined,
        limit: 30,
      }),
    );
    return result(
      rows(d.jobs).map((j) =>
        record(
          'Remotive',
          `${j.title} · ${j.company_name}`,
          j.url,
          {
            Company: j.company_name,
            Category: j.category,
            'Job type': j.job_type,
            Location: j.candidate_required_location,
            Salary: j.salary || undefined,
          },
          {
            id: String(j.id),
            date: isoDay(j.publication_date),
            dateLabel: 'Posted',
            description: plain(j.description, 600),
          },
        ),
      ),
    );
  },

  async 'federal-spending'({ q }) {
    const d = await json(
      'https://api.usaspending.gov/api/v2/references/toptier_agencies/',
    );
    const items = rows(d.results)
      .filter((a) => words(q, a.agency_name, a.abbreviation, a.toptier_code))
      .sort(
        (a, b) =>
          (num(b.budget_authority_amount) || 0) -
          (num(a.budget_authority_amount) || 0),
      )
      .slice(0, 30);
    return result(
      items.map((a) => {
        const budget = num(a.budget_authority_amount);
        const obligated = num(a.obligated_amount);
        const outlay = num(a.outlay_amount);
        const pct = num(a.percentage_of_total_budget_authority);
        return record(
          'USAspending.gov',
          `${a.agency_name}${a.abbreviation ? ` (${a.abbreviation})` : ''}`,
          `https://www.usaspending.gov/agency/${a.agency_slug || a.toptier_code}`,
          {
            'Budget authority':
              budget !== null ? `$${number(budget / 1e9, 2)}B` : undefined,
            Obligated:
              obligated !== null ? `$${number(obligated / 1e9, 2)}B` : undefined,
            Outlays: outlay !== null ? `$${number(outlay / 1e9, 2)}B` : undefined,
            'Share of federal budget':
              pct !== null ? `${(pct * 100).toFixed(2)}%` : undefined,
            'Fiscal year': a.active_fy,
            'Agency code': a.toptier_code,
          },
          {
            id: String(a.agency_id || a.toptier_code),
            date: a.active_fy ? `FY ${a.active_fy}` : undefined,
            dateLabel: 'Active fiscal year',
          },
        );
      }),
    );
  },

  async 'open-datasets'({ q }) {
    const d = await json(
      address('https://www.data.gov.uk/api/action/package_search', {
        q: q || 'transport',
        rows: 24,
      }),
    );
    const list = rows(d.result?.results);
    return result(
      list.map((pkg) => {
        const formats = [
          ...new Set(
            rows(pkg.resources || [])
              .map((r) => plain(r.format))
              .filter(Boolean),
          ),
        ]
          .slice(0, 5)
          .join(' · ');
        const firstResource = (pkg.resources || []).find((r: Row) => r.url);
        return record(
          'data.gov.uk',
          pkg.title,
          `https://www.data.gov.uk/dataset/${pkg.id}/${pkg.name}`,
          {
            Publisher: pkg.organization?.title,
            Licence: pkg.license_title,
            Formats: formats,
            Resources: Array.isArray(pkg.resources) ? pkg.resources.length : undefined,
          },
          {
            id: pkg.id,
            date: isoDay(pkg.metadata_modified),
            dateLabel: 'Updated',
            description: plain(pkg.notes, 600),
            links: firstResource
              ? [{ name: `Download (${firstResource.format || 'data'})`, url: firstResource.url }]
              : undefined,
          },
        );
      }),
    );
  },

  async 'drug-shortages'({ status, q }) {
    const api = 'https://api.fda.gov/drug/shortages.json';
    const phrase = q.replace(/[^\p{L}\p{N} -]/gu, ' ').trim();
    const search = [
      status !== 'all' && `status:"${status}"`,
      phrase &&
        `(generic_name:"${phrase}" OR company_name:"${phrase}" OR therapeutic_category:"${phrase}")`,
    ]
      .filter(Boolean)
      .join(' AND ');
    let d;
    try {
      d = await json(address(api, { search: search || undefined, limit: 25 }));
    } catch (e) {
      if (e instanceof Error && e.message === 'Source HTTP 404' && search)
        return result([], 'No FDA drug shortage notices matched this filter.');
      throw e;
    }
    return result(
      rows(d.results).map((p) =>
        record(
          'US FDA Drug Shortages',
          p.generic_name || p.presentation,
          address(api, {
            search: p.package_ndc
              ? `package_ndc:"${p.package_ndc}"`
              : `generic_name:"${p.generic_name}"`,
          }),
          {
            Status: p.status || p.update_type,
            Company: p.company_name,
            Category: Array.isArray(p.therapeutic_category)
              ? p.therapeutic_category.join(' · ')
              : p.therapeutic_category,
            'Dosage form': p.dosage_form,
            'Package NDC': p.package_ndc,
            Availability: p.availability,
          },
          {
            id: `${p.package_ndc || p.generic_name}-${p.update_date || ''}`,
            date: p.update_date || p.initial_posting_date,
            dateLabel: 'FDA updated',
            description: p.related_info || p.shortage_reason || p.presentation,
          },
        ),
      ),
    );
  },

  async 'who-indicators'({ q }) {
    const phrase = q.replace(/['<>]/g, '').trim();
    const filter = phrase
      ? `contains(IndicatorName,'${phrase}')`
      : undefined;
    const d = await json(
      address('https://ghoapi.azureedge.net/api/Indicator', {
        $top: 30,
        $filter: filter,
      }),
    );
    return result(
      rows(d.value).map((ind) =>
        record(
          'World Health Organization',
          ind.IndicatorName,
          `https://www.who.int/data/gho/data/indicators/indicator-details/GHO/${encodeURIComponent(ind.IndicatorCode)}`,
          {
            'Indicator code': ind.IndicatorCode,
            Language: ind.Language,
          },
          {
            id: ind.IndicatorCode,
            links: [
              {
                name: 'WHO GHO JSON data',
                url: `https://ghoapi.azureedge.net/api/${encodeURIComponent(ind.IndicatorCode)}?$top=20`,
              },
            ],
          },
        ),
      ),
      !rows(d.value).length
        ? `No WHO Global Health Observatory indicators matched "${phrase}".`
        : undefined,
    );
  },

  async 'nvd-cves'({ q, severity }) {
    const d = await json(
      address('https://services.nvd.nist.gov/rest/json/cves/2.0', {
        keywordSearch: q || undefined,
        cvssV3Severity: severity === 'all' ? undefined : severity,
        resultsPerPage: 20,
      }),
    );
    return result(
      rows(d.vulnerabilities).map((entry) => {
        const cve = entry.cve || {};
        const desc =
          (cve.descriptions || []).find((x: Row) => x.lang === 'en')?.value || '';
        const cvss =
          cve.metrics?.cvssMetricV31?.[0]?.cvssData ||
          cve.metrics?.cvssMetricV30?.[0]?.cvssData ||
          cve.metrics?.cvssMetricV40?.[0]?.cvssData;
        return record(
          'US NIST NVD',
          cve.id,
          'https://nvd.nist.gov/vuln/detail/' + encodeURIComponent(cve.id),
          {
            Severity: cvss?.baseSeverity || cve.vulnStatus,
            'CVSS score': cvss?.baseScore !== undefined ? String(cvss.baseScore) : undefined,
            'Attack vector': cvss?.attackVector,
            Status: cve.vulnStatus,
          },
          {
            id: cve.id,
            date: isoDay(cve.published),
            dateLabel: 'Published',
            description: plain(desc, 650),
          },
        );
      }),
      d.totalResults !== undefined
        ? `${number(num(d.totalResults) || 0, 0)} matching CVEs in NIST NVD.`
        : undefined,
    );
  },

  async 'tech-pulse'({ q }) {
    const ids = rows(
      await json('https://hacker-news.firebaseio.com/v0/topstories.json'),
    ).slice(0, 24);
    const stories = await Promise.all(
      ids.map((id) =>
        json(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).catch(
          () => null,
        ),
      ),
    );
    return result(
      stories
        .filter((s) => s && s.title && words(q, s.title, s.by, s.url))
        .map((s) =>
          record(
            'Hacker News',
            s.title,
            s.url || `https://news.ycombinator.com/item?id=${s.id}`,
            {
              Points: s.score,
              Comments: s.descendants,
              Submitted: s.by,
            },
            {
              id: String(s.id),
              date:
                num(s.time) !== null
                  ? new Date(num(s.time)! * 1000).toISOString()
                  : undefined,
              dateLabel: 'Posted',
              links: [
                {
                  name: 'Discussion thread',
                  url: `https://news.ycombinator.com/item?id=${s.id}`,
                },
              ],
            },
          ),
        ),
    );
  },

  async 'volcano-alerts'() {
    const d = await json(
      'https://volcanoes.usgs.gov/hans-public/api/volcano/getElevatedVolcanoes',
    );
    return result(
      rows(d).map((v) =>
        record(
          'US Geological Survey',
          `${v.volcano_name} · ${v.alert_level} (${v.color_code})`,
          v.notice_url || 'https://www.usgs.gov/programs/VHP',
          {
            'Alert level': v.alert_level,
            'Aviation color': v.color_code,
            Observatory: v.obs_fullname,
            'Volcano ID': v.vnum,
          },
          {
            id: v.notice_identifier || v.vnum,
            date: v.sent_utc,
            dateLabel: 'Notice issued (UTC)',
          },
        ),
      ),
      'Elevated US volcanoes currently at Advisory, Watch or Warning status.',
    );
  },

  async 'sec-fulltext'({ q, form }) {
    const d = await json(
      address('https://efts.sec.gov/LATEST/search-index', {
        q: `"${q}"`,
        forms: form === 'all' ? undefined : form,
      }),
      { headers: secHeaders },
    );
    const hits = rows(d.hits?.hits).slice(0, 24);
    return result(
      hits.map((h) => {
        const s = h._source || {};
        const cik = String(s.ciks?.[0] || '').replace(/^0+/, '');
        const adsh = String(s.adsh || '').replaceAll('-', '');
        const docFile = String(h._id || '').split(':')[1] || '';
        const url =
          cik && adsh && docFile
            ? `https://www.sec.gov/Archives/edgar/data/${cik}/${adsh}/${docFile}`
            : `https://www.sec.gov/edgar/search/#/q=${encodeURIComponent(q)}`;
        return record(
          'US SEC EDGAR',
          `${s.display_names?.[0] || 'SEC Registrant'} · ${s.form}`,
          url,
          {
            Form: s.form,
            'Period ending': s.period_ending,
            'Accession number': s.adsh,
            'File state': s.biz_states?.[0],
          },
          {
            id: h._id,
            date: s.file_date,
            dateLabel: 'Filed',
          },
        );
      }),
      d.hits?.total?.value !== undefined
        ? `${number(num(d.hits.total.value) || 0, 0)} EDGAR filings mention "${q}".`
        : undefined,
    );
  },

  async 'imf-outlook'({ country3, indicator }) {
    const labels: Record<string, [string, string]> = {
      NGDP_RPCH: ['Real GDP growth (IMF WEO)', '%'],
      PCPIPCH: ['Consumer price inflation (IMF WEO)', '%'],
      GGXWDG_NGDP: ['General govt gross debt (IMF WEO)', '% of GDP'],
      LUR: ['Unemployment rate (IMF WEO)', '%'],
    };
    const [name, unit] = labels[indicator] || [indicator, '%'];
    const url = `https://www.imf.org/external/datamapper/${indicator}/WEOWORLD/${country3}`;
    const d = await json(
      `https://www.imf.org/external/datamapper/api/v1/${encodeURIComponent(indicator)}/${encodeURIComponent(country3)}`,
    );
    const seriesObj = d.values?.[indicator]?.[country3] || {};
    const points = Object.entries(seriesObj)
      .filter(([yr]) => yr >= '2010' && yr <= '2030')
      .map(([yr, val]) => ({ time: yr, value: num(val) }))
      .filter((p) => p.value !== null);
    if (!points.length)
      return result([], `IMF DataMapper returned no observations for ${country3}.`);
    return observations(
      chart(
        `${country3} · ${name}`,
        unit,
        'IMF World Economic Outlook',
        url,
        points,
      ),
      'Includes official IMF World Economic Outlook historical estimates and forward projections.',
    );
  },

  async 'river-discharge'({ place, region }) {
    const city = await locate(place, region);
    if (!city) return result([], 'No watershed or city matched this search.');
    const url = address('https://flood-api.open-meteo.com/v1/flood', {
      latitude: city.lat,
      longitude: city.lon,
      daily: 'river_discharge,river_discharge_mean,river_discharge_max',
      forecast_days: 14,
    });
    const d = await json(url);
    const daily = d.daily;
    if (!Array.isArray(daily?.time)) throw Error('Missing river discharge forecast.');
    const points = (daily.time as string[]).map((day, i) => ({
      time: day,
      value: num(daily.river_discharge?.[i]),
      i,
    }));
    return {
      ...result(
        points.map(({ time, i }) => {
          const flow = num(daily.river_discharge?.[i]);
          const mean = num(daily.river_discharge_mean?.[i]);
          const ratio =
            flow !== null && mean !== null && mean > 0
              ? `${((flow / mean) * 100).toFixed(0)}% of ensemble mean`
              : undefined;
          return record(
            'GloFAS via Open-Meteo',
            `${city.name} · ${time}`,
            url,
            {
              'River discharge (m³/s)': flow !== null ? number(flow, 2) : undefined,
              'Ensemble mean (m³/s)': mean !== null ? number(mean, 2) : undefined,
              'Ensemble max (m³/s)':
                num(daily.river_discharge_max?.[i]) !== null
                  ? number(num(daily.river_discharge_max?.[i])!, 2)
                  : undefined,
              'Relative flow': ratio,
            },
            { id: `flood-${city.name}-${time}`, date: time, dateLabel: 'Forecast day' },
          );
        }),
      ),
      series: chart(
        `${city.name} · River discharge forecast (GloFAS)`,
        'm³/s',
        'GloFAS via Open-Meteo',
        url,
        points,
      ),
    };
  },

  async 'npm-trends'({ pkg }) {
    const clean = pkg.trim();
    const url = `https://api.npmjs.org/downloads/range/last-month/${encodeURIComponent(clean)}`;
    const d = await json(url).catch((e) => {
      if (e instanceof Error && e.message === 'Source HTTP 404') return null;
      throw e;
    });
    if (!d || !Array.isArray(d.downloads))
      return result([], `No npm download history found for package "${clean}".`);
    const points = (d.downloads as Row[]).map((r) => ({
      time: String(r.day),
      value: num(r.downloads),
    }));
    const total = points.reduce((s, p) => s + (p.value || 0), 0);
    return observations(
      chart(
        `npm downloads · ${d.package}`,
        'downloads / day',
        'npm Registry',
        `https://www.npmjs.com/package/${encodeURIComponent(clean)}`,
        points,
      ),
      `30-day total: ${number(total, 0)} downloads across ${points.length} days.`,
    );
  },

  async 'worldbank-projects'({ q }) {
    const d = await json(
      address('https://search.worldbank.org/api/v2/projects', {
        format: 'json',
        rows: 24,
        qterm: q || 'energy',
      }),
    );
    const list = Object.values(d.projects || {}) as Row[];
    return result(
      list.map((p) =>
        record(
          'World Bank Projects',
          p.project_name,
          p.url || `https://projects.worldbank.org/en/projects-operations/project-detail/${p.id}`,
          {
            'Project ID': p.id,
            Country: Array.isArray(p.countryname)
              ? p.countryname.join(', ')
              : p.countryshortname,
            Region: p.regionname,
            Status: p.projectstatusdisplay || p.status,
            'Total commitment':
              p.curr_total_commitment ? `$${p.curr_total_commitment}M` : undefined,
            Instrument: p.lendinginstr,
          },
          {
            id: p.id,
            date: isoDay(p.boardapprovaldate),
            dateLabel: 'Board approved',
          },
        ),
      ),
    );
  },

  async 'un-sdgs'({ q }) {
    const d = await json(
      'https://unstats.un.org/sdgapi/v1/sdg/Goal/List?includechildren=false',
    );
    return result(
      rows(d)
        .filter((g) => words(q, g.code, g.title, g.description))
        .map((g) =>
          record(
            'United Nations Statistics',
            `SDG ${g.code} · ${g.title}`,
            `https://sdgs.un.org/goals/goal${g.code}`,
            {
              Goal: `Goal ${g.code}`,
            },
            {
              id: 'sdg-' + g.code,
              description: g.description,
            },
          ),
        ),
    );
  },
};
