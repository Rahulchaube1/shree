export type Fact = { label: string; value: string };
export type FlightSegment = {
  from: string;
  to: string;
  number?: string;
  departs?: string;
  arrives?: string;
  operatedBy?: string;
};
export type FlightLeg = {
  from: string;
  to: string;
  departs?: string;
  arrives?: string;
  minutes?: number;
  stops?: number;
  segments?: FlightSegment[];
};
export type FlightDetails = {
  outbound: FlightLeg;
  inbound?: FlightLeg;
  cabin?: string;
  cabinBag?: string;
  checkedBag?: string;
  conditions?: string;
  aircraft?: string;
};
export type FareSource = {
  name: string;
  count: number;
  status: 'returned' | 'empty' | 'unavailable' | 'partial';
};
export type Fare = {
  amount: number;
  currency: string;
  seller: string;
  kind: 'quote' | 'published';
  route: string;
  departure: string;
  returnDate?: string;
};
export type AirportChoice = {
  iata: string;
  name: string;
  city: string;
  ident: string;
  lat: number;
  lon: number;
  km: number;
};
export type MapPin = {
  lat: number;
  lon: number;
  label: string;
  detail?: string;
};
export type TravelMapData = {
  title: string;
  pins: MapPin[];
  route?: boolean;
  trafficUrl?: string;
};
export type RecordItem = {
  fare?: Fare;
  flight?: FlightDetails;
  carrier?: { code: string; name: string };
  verifiable?: false;

  snapshot?: string;
  sourceKey?: string;
  id: string;
  title: string;
  url: string;
  source: string;
  description?: string;
  date?: string;
  dateLabel?: string;
  image?: string;
  facts: Fact[];
  links?: { name: string; url: string }[];
  citation?: {
    doi: string;
    authors: string[];
    year?: string;
    journal?: string;
  };
  status?: 'in-play' | 'scheduled' | 'final';
};
export type Series = {
  name: string;
  unit: string;
  source: string;
  url: string;
  points: { time: string; value: number }[];
};
export type Results = {
  items: RecordItem[];
  fareSources?: FareSource[];
  otherDates?: Pick<Fare, 'departure' | 'seller' | 'amount' | 'currency'>[];
  alternatives?: { from: AirportChoice[]; to: AirportChoice[] };
  localZone?: string;
  series?: Series;
  map?: TravelMapData;
  resources?: { name: string; url: string }[];
  notice?: string;
  checkedAt?: string;
  stale?: boolean;
  more?: string;
};
export type Values = Record<string, string>;
export type Lookup = (v: Values) => Promise<Results>;
export function csv(rows: (string | number)[][]) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let val = String(cell);
          if (
            /^[\s]*[=+@\t\r]/.test(val) ||
            (/^\s*-/.test(val) && !/^-\d+(?:\.\d+)?$/.test(val))
          )
            val = "'" + val;
          return '"' + val.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
}
export function citationText(r: RecordItem) {
  const c = r.citation;
  if (!c) return '';
  return (
    [
      'TY  - JOUR',
      'TI  - ' + r.title,
      ...c.authors.map((n) => 'AU  - ' + n),
      c.year ? 'PY  - ' + c.year : '',
      c.journal ? 'JO  - ' + c.journal : '',
      'DO  - ' + c.doi,
      'UR  - ' + r.url,
      'ER  - ',
    ]
      .filter(Boolean)
      .join('\r\n') + '\r\n'
  );
}

export function bibtexText(r: RecordItem) {
  const c = r.citation;
  if (!c) return '';
  const lead = (c.authors[0] || 'work')
    .split(/[,\s]+/)[0]
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
  const key = (lead || 'ref') + (c.year || '') + '_' + r.id.slice(0, 6);
  const esc = (s: string) => s.replace(/[{}]/g, '');
  return (
    [
      `@article{${key},`,
      `  title = {${esc(r.title)}},`,
      c.authors.length ? `  author = {${esc(c.authors.join(' and '))}},` : '',
      c.year ? `  year = {${esc(c.year)}},` : '',
      c.journal ? `  journal = {${esc(c.journal)}},` : '',
      c.doi ? `  doi = {${esc(c.doi)}},` : '',
      `  url = {${r.url}}`,
      '}',
    ]
      .filter(Boolean)
      .join('\n') + '\n'
  );
}

export function recordMarkdown(p: RecordItem) {
  const lines = [
    `### ${p.title}`,
    `**Source:** ${p.source}${p.date ? ` · ${p.dateLabel || 'Date'}: ${p.date}` : ''}`,
    `**URL:** ${p.url}`,
  ];
  if (p.description) lines.push('', p.description);
  if (p.facts.length) {
    lines.push('', ...p.facts.map((f) => `- **${f.label}:** ${f.value}`));
  }
  return lines.join('\n');
}

export function recordQuestion(p: RecordItem) {
  const context = [
    p.title,
    p.source,
    p.date && [p.dateLabel, p.date].filter(Boolean).join(' '),
    ...p.facts.slice(0, 8).map((f) => f.label + ' = ' + f.value),
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 1500);
  return [
    'Read the original source below and explain this record in plain language. When the source is accessible, quote one short passage or data label and cite it. Include its reporting date and identify any information you could not check.',
    p.url,
    context,
  ].join('\n');
}
