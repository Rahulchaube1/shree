import type { Bar, FinanceRecord, Instrument, Quote } from './market';

export type Receipt = {
  label:
    | 'Publisher verified'
    | 'Record verified'
    | 'Close cross-checked'
    | 'Rate cross-checked';
  detail: string;
  period: string;
  checkedAt: string;
  sources: { name: string; url: string }[];
};
export const agencies = {
  fed: {
    name: 'Federal Reserve Board',
    region: 'United States',
    feed: 'https://www.federalreserve.gov/feeds/press_all.xml',
    paths: ['/newsevents/pressreleases/'],
  },
  sebi: {
    name: 'SEBI',
    region: 'India',
    feed: 'https://www.sebi.gov.in/sebirss.xml',
    paths: [
      '/media-and-notifications/',
      '/legal/',
      '/reports-and-statistics/',
      '/enforcement/',
      '/sebi_data/',
      '/filings/',
      '/statistics/',
    ],
  },
  ecb: {
    name: 'European Central Bank',
    region: 'Euro area',
    feed: 'https://www.ecb.europa.eu/rss/press.html',
    paths: ['/press/'],
  },
  boe: {
    name: 'Bank of England',
    region: 'United Kingdom',
    feed: 'https://www.bankofengland.co.uk/rss/news',
    paths: [
      '/news/',
      '/statistics/',
      '/speech/',
      '/paper/',
      '/report/',
      '/prudential-regulation/',
      '/monetary-policy-summary-and-minutes/',
    ],
  },
  boc: {
    name: 'Bank of Canada',
    region: 'Canada',
    feed: 'https://www.bankofcanada.ca/content_type/press-releases/feed/',
    paths: Array.from({ length: 20 }, (_, i) => '/' + (2015 + i) + '/'),
  },
  rba: {
    name: 'Reserve Bank of Australia',
    region: 'Australia',
    feed: 'https://www.rba.gov.au/rss/rss-cb-media-releases.xml',
    paths: ['/media-releases/'],
  },
  eia: {
    name: 'U.S. Energy Information Administration',
    region: 'United States',
    feed: 'https://www.eia.gov/rss/todayinenergy.xml',
    paths: ['/todayinenergy/'],
  },
  bis: {
    name: 'Bank for International Settlements',
    region: 'Global',
    feed: 'https://www.bis.org/doclist/all_pressrels.rss',
    paths: ['/press/', '/media-releases/'],
  },
};
export type Agency = keyof typeof agencies;
export type Release = {
  title: string;
  url: string;
  publisher: string;
  agency: Agency;
  date: string;
  receipt: Receipt;
};
const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
export function validDay(day: unknown): day is string {
  return (
    typeof day === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  );
}
export function releaseRecord(
  id: Agency,
  title: string,
  link: string,
  stamp: string,
  checkedAt: string,
): Release | null {
  const agency = agencies[id];
  let u: URL;
  try {
    u = new URL(link);
  } catch {
    return null;
  }
  const path = u.pathname.replace(/\/{2,}/g, '/');
  if (
    u.origin !== new URL(agency.feed).origin ||
    u.username ||
    u.password ||
    !agency.paths.some((p) => path.startsWith(p)) ||
    !title.trim()
  )
    return null;
  const short = stamp
    .trim()
    .match(/^(\d{1,2}) ([A-Z][a-z]{2}),? (\d{4})(?: [+-]\d{4})?$/);
  let date: string;
  if (short) {
    date = [
      short[3],
      String(months.indexOf(short[2]) + 1).padStart(2, '0'),
      short[1].padStart(2, '0'),
    ].join('-');
    if (!validDay(date)) return null;
  } else if (validDay(stamp)) date = stamp;
  else {
    const time = Date.parse(stamp);
    if (!Number.isFinite(time)) return null;
    date = new Date(time).toISOString();
  }
  if (Date.parse(date) > Date.parse(checkedAt) + 60000) return null;
  return {
    title: title.trim(),
    url: u.href,
    publisher: agency.name,
    agency: id,
    date,
    receipt: {
      label: 'Publisher verified',
      period: date.slice(0, 10),
      checkedAt,
      detail:
        'This dated release appears in the publisher’s own feed and links to a publication on its website.',
      sources: [
        { name: 'Original publication', url: u.href },
        { name: 'Publisher feed', url: agency.feed },
      ],
    },
  };
}
// World Bank country directory, excluding regional aggregates.
export const countries = {
  AFG: 'Afghanistan',
  ALB: 'Albania',
  DZA: 'Algeria',
  ASM: 'American Samoa',
  AND: 'Andorra',
  AGO: 'Angola',
  ATG: 'Antigua and Barbuda',
  ARG: 'Argentina',
  ARM: 'Armenia',
  ABW: 'Aruba',
  AUS: 'Australia',
  AUT: 'Austria',
  AZE: 'Azerbaijan',
  BHS: 'Bahamas, The',
  BHR: 'Bahrain',
  BGD: 'Bangladesh',
  BRB: 'Barbados',
  BLR: 'Belarus',
  BEL: 'Belgium',
  BLZ: 'Belize',
  BEN: 'Benin',
  BMU: 'Bermuda',
  BTN: 'Bhutan',
  BOL: 'Bolivia',
  BIH: 'Bosnia and Herzegovina',
  BWA: 'Botswana',
  BRA: 'Brazil',
  VGB: 'British Virgin Islands',
  BRN: 'Brunei Darussalam',
  BGR: 'Bulgaria',
  BFA: 'Burkina Faso',
  BDI: 'Burundi',
  CPV: 'Cabo Verde',
  KHM: 'Cambodia',
  CMR: 'Cameroon',
  CAN: 'Canada',
  CYM: 'Cayman Islands',
  CAF: 'Central African Republic',
  TCD: 'Chad',
  CHI: 'Channel Islands',
  CHL: 'Chile',
  CHN: 'China',
  COL: 'Colombia',
  COM: 'Comoros',
  COD: 'Congo, Dem. Rep.',
  COG: 'Congo, Rep.',
  CRI: 'Costa Rica',
  CIV: "Cote d'Ivoire",
  HRV: 'Croatia',
  CUB: 'Cuba',
  CUW: 'Curacao',
  CYP: 'Cyprus',
  CZE: 'Czechia',
  DNK: 'Denmark',
  DJI: 'Djibouti',
  DMA: 'Dominica',
  DOM: 'Dominican Republic',
  ECU: 'Ecuador',
  EGY: 'Egypt, Arab Rep.',
  SLV: 'El Salvador',
  GNQ: 'Equatorial Guinea',
  ERI: 'Eritrea',
  EST: 'Estonia',
  SWZ: 'Eswatini',
  ETH: 'Ethiopia',
  FRO: 'Faroe Islands',
  FJI: 'Fiji',
  FIN: 'Finland',
  FRA: 'France',
  PYF: 'French Polynesia',
  GAB: 'Gabon',
  GMB: 'Gambia, The',
  GEO: 'Georgia',
  DEU: 'Germany',
  GHA: 'Ghana',
  GIB: 'Gibraltar',
  GRC: 'Greece',
  GRL: 'Greenland',
  GRD: 'Grenada',
  GUM: 'Guam',
  GTM: 'Guatemala',
  GIN: 'Guinea',
  GNB: 'Guinea-Bissau',
  GUY: 'Guyana',
  HTI: 'Haiti',
  HND: 'Honduras',
  HKG: 'Hong Kong SAR, China',
  HUN: 'Hungary',
  ISL: 'Iceland',
  IND: 'India',
  IDN: 'Indonesia',
  IRN: 'Iran, Islamic Rep.',
  IRQ: 'Iraq',
  IRL: 'Ireland',
  IMN: 'Isle of Man',
  ISR: 'Israel',
  ITA: 'Italy',
  JAM: 'Jamaica',
  JPN: 'Japan',
  JOR: 'Jordan',
  KAZ: 'Kazakhstan',
  KEN: 'Kenya',
  KIR: 'Kiribati',
  PRK: "Korea, Dem. People's Rep.",
  KOR: 'Korea, Rep.',
  XKX: 'Kosovo',
  KWT: 'Kuwait',
  KGZ: 'Kyrgyz Republic',
  LAO: 'Lao PDR',
  LVA: 'Latvia',
  LBN: 'Lebanon',
  LSO: 'Lesotho',
  LBR: 'Liberia',
  LBY: 'Libya',
  LIE: 'Liechtenstein',
  LTU: 'Lithuania',
  LUX: 'Luxembourg',
  MAC: 'Macao SAR, China',
  MDG: 'Madagascar',
  MWI: 'Malawi',
  MYS: 'Malaysia',
  MDV: 'Maldives',
  MLI: 'Mali',
  MLT: 'Malta',
  MHL: 'Marshall Islands',
  MRT: 'Mauritania',
  MUS: 'Mauritius',
  MEX: 'Mexico',
  FSM: 'Micronesia, Fed. Sts.',
  MDA: 'Moldova',
  MCO: 'Monaco',
  MNG: 'Mongolia',
  MNE: 'Montenegro',
  MAR: 'Morocco',
  MOZ: 'Mozambique',
  MMR: 'Myanmar',
  NAM: 'Namibia',
  NRU: 'Naoero',
  NPL: 'Nepal',
  NLD: 'Netherlands',
  NCL: 'New Caledonia',
  NZL: 'New Zealand',
  NIC: 'Nicaragua',
  NER: 'Niger',
  NGA: 'Nigeria',
  MKD: 'North Macedonia',
  MNP: 'Northern Mariana Islands',
  NOR: 'Norway',
  OMN: 'Oman',
  PAK: 'Pakistan',
  PLW: 'Palau',
  PAN: 'Panama',
  PNG: 'Papua New Guinea',
  PRY: 'Paraguay',
  PER: 'Peru',
  PHL: 'Philippines',
  POL: 'Poland',
  PRT: 'Portugal',
  PRI: 'Puerto Rico (US)',
  QAT: 'Qatar',
  ROU: 'Romania',
  RUS: 'Russian Federation',
  RWA: 'Rwanda',
  WSM: 'Samoa',
  SMR: 'San Marino',
  STP: 'Sao Tome and Principe',
  SAU: 'Saudi Arabia',
  SEN: 'Senegal',
  SRB: 'Serbia',
  SYC: 'Seychelles',
  SLE: 'Sierra Leone',
  SGP: 'Singapore',
  SXM: 'Sint Maarten (Dutch part)',
  SVK: 'Slovak Republic',
  SVN: 'Slovenia',
  SLB: 'Solomon Islands',
  SOM: 'Somalia, Fed. Rep.',
  ZAF: 'South Africa',
  SSD: 'South Sudan',
  ESP: 'Spain',
  LKA: 'Sri Lanka',
  KNA: 'St. Kitts and Nevis',
  LCA: 'St. Lucia',
  MAF: 'St. Martin (French part)',
  VCT: 'St. Vincent and the Grenadines',
  SDN: 'Sudan',
  SUR: 'Suriname',
  SWE: 'Sweden',
  CHE: 'Switzerland',
  SYR: 'Syrian Arab Republic',
  TJK: 'Tajikistan',
  TZA: 'Tanzania',
  THA: 'Thailand',
  TLS: 'Timor-Leste',
  TGO: 'Togo',
  TON: 'Tonga',
  TTO: 'Trinidad and Tobago',
  TUN: 'Tunisia',
  TUR: 'Turkiye',
  TKM: 'Turkmenistan',
  TCA: 'Turks and Caicos Islands',
  TUV: 'Tuvalu',
  UGA: 'Uganda',
  UKR: 'Ukraine',
  ARE: 'United Arab Emirates',
  GBR: 'United Kingdom',
  USA: 'United States',
  URY: 'Uruguay',
  UZB: 'Uzbekistan',
  VUT: 'Vanuatu',
  VEN: 'Venezuela, RB',
  VNM: 'Viet Nam',
  VIR: 'Virgin Islands (U.S.)',
  PSE: 'West Bank and Gaza',
  YEM: 'Yemen, Rep.',
  ZMB: 'Zambia',
  ZWE: 'Zimbabwe',
} as const;
export type Country = keyof typeof countries;
export const indicators = {
  'NY.GDP.MKTP.KD.ZG': { name: 'Real GDP growth', unit: 'annual %' },
  'FP.CPI.TOTL.ZG': { name: 'Consumer price inflation', unit: 'annual %' },
  'SL.UEM.TOTL.ZS': {
    name: 'Unemployment',
    unit: '% of labor force · modeled ILO estimate',
  },
  'NY.GDP.PCAP.CD': { name: 'GDP per capita', unit: 'current US$' },
  'BN.CAB.XOKA.GD.ZS': { name: 'Current account balance', unit: '% of GDP' },
  'BX.KLT.DINV.WD.GD.ZS': {
    name: 'Foreign direct investment, net inflows',
    unit: '% of GDP',
  },
  'FS.AST.PRVT.GD.ZS': {
    name: 'Domestic credit to the private sector',
    unit: '% of GDP',
  },
  'CM.MKT.LCAP.GD.ZS': {
    name: 'Listed company market capitalization',
    unit: '% of GDP',
  },
  'NE.TRD.GNFS.ZS': { name: 'Trade', unit: '% of GDP' },
  'NV.IND.MANF.ZS': { name: 'Manufacturing value added', unit: '% of GDP' },
} as const;
export type Metric = keyof typeof indicators;
export type MacroRecord = {
  id: Metric;
  country: Country;
  revised: string | null;
  points: { year: number; value: number }[];
  api: string;
  source: string;
  checkedAt: string;
};
export const seriesURL = (country: Country, id: Metric) =>
  'https://api.worldbank.org/v2/country/' +
  country +
  '/indicator/' +
  id +
  '?format=json&per_page=12&source=2';
export function macroRecord(
  raw: any,
  country: Country,
  id: Metric,
  checkedAt: string,
): MacroRecord | null {
  const [meta, rows] = Array.isArray(raw) ? raw : [];
  if (String(meta?.sourceid) !== '2' || !Array.isArray(rows)) return null;
  const values = new Map<number, number>();
  for (const row of rows)
    if (
      row?.indicator?.id === id &&
      row.countryiso3code === country &&
      /^\d{4}$/.test(row.date) &&
      Number(row.date) <= Number(checkedAt.slice(0, 4)) &&
      typeof row.value === 'number' &&
      Number.isFinite(row.value)
    )
      values.set(Number(row.date), row.value);
  if (!values.size) return null;
  const points = Array.from(values, ([year, value]) => ({ year, value })).sort(
    (a, b) => b.year - a.year,
  );
  return {
    id,
    country,
    points,
    checkedAt,
    revised: validDay(meta.lastupdated) ? meta.lastupdated : null,
    api: seriesURL(country, id),
    source:
      'https://data.worldbank.org/indicator/' +
      id +
      (rows.some(
        (r: any) =>
          r?.countryiso3code === country && /^[A-Z]{2}$/.test(r.country?.id),
      )
        ? '?locations=' +
          rows.find(
            (r: any) =>
              r?.countryiso3code === country &&
              /^[A-Z]{2}$/.test(r.country?.id),
          ).country.id
        : ''),
  };
}
export function alignedYears(
  first: MacroRecord | undefined,
  other: MacroRecord | undefined,
) {
  if (!first || !other || first.id !== other.id) return [];
  return first.points.flatMap((a) => {
    const b = other.points.find((p) => p.year === a.year);
    return b ? [{ year: a.year, value: a.value, peer: b.value }] : [];
  });
}
export const closeSeries = {
  '^IXIC': 'NASDAQCOM',
  '^DJI': 'DJIA',
  '^GSPC': 'SP500',
} as const;
export type Closing = { day: string; value: number; receipt: Receipt };
export function matchClose(
  symbol: keyof typeof closeSeries,
  bars: Bar[],
  csv: string,
  latestComplete: string,
  checkedAt: string,
): Closing | null {
  const series = closeSeries[symbol],
    lines = csv.trim().split(/\r?\n/);
  if (!series || lines.shift() !== 'observation_date,' + series) return null;
  const rows = lines
    .flatMap((line) => {
      const [day, v] = line.split(',');
      return validDay(day) &&
        day <= latestComplete &&
        v?.trim() &&
        Number.isFinite(Number(v))
        ? [{ day, value: Number(v) }]
        : [];
    })
    .sort((a, b) => b.day.localeCompare(a.day));
  const ref = rows[0],
    bar = ref && bars.find((b) => b.day === ref.day);
  if (
    !bar ||
    !ref ||
    Date.parse(checkedAt) - Date.parse(ref.day) > 8 * 86400000 ||
    !Number.isFinite(bar.close) ||
    Math.round(bar.close * 100) !== Math.round(ref.value * 100)
  )
    return null;
  return {
    ...ref,
    receipt: {
      label: 'Close cross-checked',
      period: ref.day,
      checkedAt,
      detail:
        'Yahoo Finance and FRED both report ' +
        ref.value.toFixed(2) +
        ' index points for this session close, rounded to two decimals.',
      sources: [
        {
          name: 'Yahoo Finance history',
          url:
            'https://finance.yahoo.com/quote/' +
            encodeURIComponent(symbol) +
            '/history/',
        },
        {
          name: 'FRED ' + series,
          url: 'https://fred.stlouisfed.org/series/' + series,
        },
      ],
    },
  };
}
export function priceRisk(base: Instrument) {
  const rows = base.bars;
  if (
    rows.length < 2 ||
    rows.some((b) => !Number.isFinite(b.close) || b.close <= 0)
  )
    return null;
  let peak = rows[0],
    worst = 0,
    high = peak,
    low = peak;
  for (const b of rows) {
    if (b.close > peak.close) peak = b;
    const loss = (b.close / peak.close - 1) * 100;
    if (loss < worst) {
      worst = loss;
      high = peak;
      low = b;
    }
  }
  const daily = ['1M', '3M', '6M', '1Y', 'YTD'].includes(base.range);
  const steps = rows.slice(1).map((b, i) => Math.log(b.close / rows[i].close));
  const sessions = base.quote.kind === 'CRYPTOCURRENCY' ? 365 : 252;
  let volatility: number | null = null;
  if (daily && steps.length >= 20) {
    const mean = steps.reduce((a, b) => a + b, 0) / steps.length;
    volatility =
      Math.sqrt(
        (steps.reduce((a, b) => a + (b - mean) ** 2, 0) / (steps.length - 1)) *
          sessions,
      ) * 100;
  }
  return {
    from: rows[0].day,
    through: rows.at(-1)!.day,
    drawdown: worst,
    peak: high.day,
    trough: low.day,
    volatility,
    annualSessions: sessions,
    observations: rows.length,
    priceReturn: (rows.at(-1)!.close / rows[0].close - 1) * 100,
  };
}
export function allocation(
  holds: Extract<FinanceRecord, { kind: 'holding' }>[],
  quotes: Quote[],
) {
  return holds
    .flatMap((h) => {
      const q = quotes.find(
        (x) => x.currency === h.currency && x.symbol === h.symbol,
      );
      return q
        ? [
            {
              symbol: h.symbol,
              currency: h.currency,
              value: q.price * h.units,
              profit: (q.price - h.cost) * h.units,
              day: q.previous != null ? (q.price - q.previous) * h.units : null,
              asOf: q.asOf,
            },
          ]
        : [];
    })
    .map((row, _, rows) => {
      const total = rows
        .filter((x) => x.currency === row.currency)
        .reduce((s, x) => s + x.value, 0);
      return { ...row, weight: total > 0 ? (row.value / total) * 100 : null };
    })
    .sort((a, b) => a.currency.localeCompare(b.currency) || b.value - a.value);
}

export function filingRecord(
  cik: string,
  issuer: unknown,
  form: unknown,
  accession: unknown,
  file: unknown,
  date: unknown,
  title: unknown,
  checkedAt: string,
) {
  if (
    !/^\d{10}$/.test(cik) ||
    Number(cik) < 1 ||
    Number(issuer) !== Number(cik) ||
    typeof form !== 'string' ||
    !/^(10-[QK]|8-K|20-F|6-K|40-F|DEF 14A)(\/A)?$/.test(form) ||
    typeof accession !== 'string' ||
    !/^\d{10}-\d{2}-\d{6}$/.test(accession) ||
    typeof file !== 'string' ||
    !/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.html?$/i.test(file) ||
    !validDay(date) ||
    date > checkedAt.slice(0, 10)
  )
    return null;
  const url =
    'https://www.sec.gov/Archives/edgar/data/' +
    Number(cik) +
    '/' +
    accession.replaceAll('-', '') +
    '/' +
    file;
  const receipt: Receipt = {
    label: 'Record verified',
    period: date,
    checkedAt,
    detail:
      'SEC EDGAR lists this form, filing date and primary document for issuer CIK ' +
      Number(cik) +
      ' under accession ' +
      accession +
      '.',
    sources: [
      { name: 'Filed document', url },
      {
        name: 'SEC submission record',
        url: 'https://data.sec.gov/submissions/CIK' + cik + '.json',
      },
    ],
  };
  return {
    date,
    form,
    title: typeof title === 'string' && title.trim() ? title : form,
    url,
    receipt,
  };
}
export function overnightRecord(raw: any, csv: string, checkedAt: string) {
  const rows = (Array.isArray(raw?.refRates) ? raw.refRates : [])
    .filter(
      (r: any) =>
        r.type === 'EFFR' &&
        validDay(r.effectiveDate) &&
        r.effectiveDate <= checkedAt.slice(0, 10) &&
        typeof r.percentRate === 'number' &&
        Number.isFinite(r.percentRate),
    )
    .sort((a: any, b: any) => b.effectiveDate.localeCompare(a.effectiveDate));
  if (!rows.length) return null;
  const row = rows[0],
    date = String(row.effectiveDate),
    rate = Number(row.percentRate);
  const lines = csv.trim().split(/\r?\n/);
  const header = lines.shift();
  const reported = new Map<string, number>();
  if (header === 'observation_date,DFF')
    for (const line of lines) {
      const [period, v] = line.split(',');
      if (validDay(period) && v?.trim() && Number.isFinite(Number(v)))
        reported.set(period, Number(v));
    }
  const common = rows.find((r: any) => reported.has(r.effectiveDate));
  const finite = (n: unknown) =>
    typeof n === 'number' && Number.isFinite(n) ? n : null;
  let joint: { date: string; rate: number; receipt: Receipt } | null = null;
  if (
    common &&
    reported.get(common.effectiveDate) === common.percentRate &&
    Date.parse(checkedAt) - Date.parse(common.effectiveDate) < 8 * 86400000
  ) {
    const period = String(common.effectiveDate),
      value = Number(common.percentRate);
    joint = {
      date: period,
      rate: value,
      receipt: {
        label: 'Rate cross-checked',
        checkedAt,
        period,
        detail:
          'The New York Fed and its FRED redistribution both report ' +
          value.toFixed(2) +
          '% for ' +
          period +
          '.',
        sources: [
          {
            name: 'New York Fed observations',
            url: 'https://markets.newyorkfed.org/api/rates/unsecured/effr/last/20.json',
          },
          { name: 'FRED DFF', url: 'https://fred.stlouisfed.org/series/DFF' },
        ],
      },
    };
  }
  return {
    date,
    rate,
    low: finite(row.percentPercentile25),
    high: finite(row.percentPercentile75),
    volume: finite(row.volumeInBillions),
    receipt: joint?.date === date ? joint.receipt : null,
    priorCheck: joint && joint.date !== date ? joint : null,
    history: rows.slice(0, 10).map((r: any) => ({
      date: String(r.effectiveDate),
      rate: Number(r.percentRate),
    })),
  };
}
export function completedSessions(
  bars: Bar[],
  sessionEnd: unknown,
  zone: string,
  now = Date.now(),
) {
  const calendar = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const today = calendar.format(now);
  const end =
    typeof sessionEnd === 'number' && Number.isFinite(sessionEnd)
      ? sessionEnd * 1000
      : 0;
  const finished = end > 0 && calendar.format(end) === today && now >= end;
  return bars.filter(
    (bar) => bar.day < today || (bar.day === today && finished),
  );
}
