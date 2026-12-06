import { instrument } from '../finance/providers';
import type { Range } from '../finance/market';
import {
  address,
  body,
  chart,
  iso,
  json,
  num,
  number,
  record,
  result,
  rows,
} from './source';
import type { Lookup, Series } from './types';

export function observations(series: Series, note?: string) {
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
const units: Record<string, string> = {
  'NY.GDP.MKTP.CD': 'current US$',
  'NY.GDP.PCAP.CD': 'current US$ per person',
  'AG.YLD.CREL.KG': 'kg per hectare',
  'AG.PRD.CREL.MT': 'metric tonnes',
  'SE.PRM.ENRL.TC.ZS': 'pupils per teacher',
};
const bank: Lookup = async ({ country, indicator }) => {
  const url =
    'https://data.worldbank.org/indicator/' +
    indicator +
    '?locations=' +
    country;
  const data = await json(
    address(
      'https://api.worldbank.org/v2/country/' +
        country +
        '/indicator/' +
        indicator,
      { format: 'json', per_page: 90 },
    ),
  );
  if (data?.[0]?.message || data?.[1] === null)
    return result(
      [],
      'The World Bank returned no observations for this country and indicator.',
    );
  const list = rows(data[1]),
    name = list[0]?.indicator?.value || indicator,
    place = list[0]?.country?.value || country;
  return observations(
    chart(
      name + ' · ' + place,
      units[indicator] || '%',
      'World Bank',
      url,
      list.map((x) => ({ time: x.date, value: num(x.value) })),
    ),
    data[0].lastupdated
      ? 'Dataset updated ' + data[0].lastupdated + '.'
      : undefined,
  );
};
const commodities: Lookup = async ({ symbol, range }) => {
  const { quote: q, bars } = await instrument(symbol, range as Range);
  const unit =
    (
      {
        'CL=F': 'USD per barrel',
        'BZ=F': 'USD per barrel',
        'NG=F': 'USD per MMBtu',
        'KC=F': 'US cents per pound',
      } as Record<string, string>
    )[symbol] || 'US cents per bushel';
  const series = chart(
    q.name,
    unit,
    'Yahoo Finance',
    q.source,
    bars.map((b) => ({ time: iso(b.time)!, value: b.close })),
  );
  return {
    ...result([
      record(
        series.source,
        q.name,
        q.source,
        {
          'Latest reported price': number(q.price, 4),
          Unit: unit,
          Contract: q.symbol,
          Exchange: q.exchange,
          Session: q.session,
          Volume: q.volume,
        },
        { date: q.asOf, dateLabel: 'Quote time' },
      ),
    ]),
    series,
  };
};
export const observationsDesk: Record<string, Lookup> = {
  macro: bank,
  housing: bank,
  forests: bank,
  yields: bank,
  renewables: bank,
  'edu-spending': bank,
  agprices: commodities,
  oil: commodities,
  async rates({ base }) {
    const url = address('https://api.frankfurter.dev/v1/latest', { base }),
      p = await json(url);
    if (!p.rates || !p.date) throw Error('Missing reference rates');
    return result(
      Object.entries(p.rates).map(([code, value]) =>
        record(
          'Frankfurter · central banks',
          p.base + ' / ' + code,
          url,
          { Rate: value, Convention: code + ' per 1 ' + p.base },
          { date: p.date, dateLabel: 'Reference date' },
        ),
      ),
    );
  },
  async houseprices({ index }) {
    const url = 'https://fred.stlouisfed.org/series/' + index;
    const raw = await body(
      address('https://fred.stlouisfed.org/graph/fredgraph.csv', { id: index }),
    );
    if (!raw.split('\n')[0].includes(index))
      throw Error('Invalid index response');
    const labels: Record<string, string> = {
      CSUSHPINSA: 'S&P Case-Shiller US National',
      SPCS20RSA: 'S&P Case-Shiller 20-City Composite',
      USSTHPI: 'FHFA All-Transactions US',
      QINN628BIS: 'BIS residential property prices · India',
      QGBN628BIS: 'BIS residential property prices · United Kingdom',
      QCAN628BIS: 'BIS residential property prices · Canada',
      QFRN628BIS: 'BIS residential property prices · France',
    };
    return observations(
      chart(
        labels[index],
        'index level',
        'FRED',
        url,
        raw
          .trim()
          .split('\n')
          .slice(1)
          .map((line) => {
            const [time, v] = line.split(',');
            return { time, value: num(v) };
          }),
      ),
    );
  },
  async sales({ borough, q }) {
    const base = 'https://data.cityofnewyork.us/resource/usep-8jbt.json',
      data = await json(
        address(base, {
          $limit: 24,
          $order: 'sale_date DESC, block, lot',
          $q: q,
          borough,
        }),
      );
    const names = [
      '',
      'Manhattan',
      'Bronx',
      'Brooklyn',
      'Queens',
      'Staten Island',
    ];
    return result(
      rows(data).map((p) =>
        record(
          'NYC Department of Finance',
          [
            p.address,
            p.apartment_number &&
            !String(p.address).endsWith(p.apartment_number)
              ? p.apartment_number
              : '',
          ]
            .filter(Boolean)
            .join(' · '),
          address(base, {
            block: p.block,
            lot: p.lot,
            borough: p.borough,
            sale_date: p.sale_date,
          }),
          {
            Borough: names[Number(p.borough)],
            Neighbourhood: p.neighborhood,
            'Sale price (USD)':
              num(p.sale_price) === null
                ? undefined
                : number(Number(p.sale_price)),
            Class: p.building_class_category,
            'Residential units': p.residential_units,
            'Gross area (ft²)': p.gross_square_feet,
            'Year built': p.year_built,
            ZIP: p.zip_code,
          },
          { date: p.sale_date?.slice(0, 10), dateLabel: 'Sale date' },
        ),
      ),
    );
  },
  async quakes({ period, mag }) {
    const p = await json(
      'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/' +
        mag +
        '_' +
        period +
        '.geojson',
    );
    return result(
      rows(p.features).map((f) => {
        const e = f.properties;
        return record(
          'US Geological Survey',
          e.place || e.title,
          e.url,
          {
            Magnitude: e.mag,
            'Depth (km)': f.geometry?.coordinates?.[2],
            Status: e.status,
            'Magnitude scale': e.magType,
          },
          { date: iso(e.time / 1000), dateLabel: 'Event time' },
        );
      }),
    );
  },
  async climate() {
    const url = 'https://gml.noaa.gov/ccgg/trends/',
      txt = await body(
        'https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv',
      );
    const pts = txt
      .split(/\r?\n/)
      .filter((l) => /^\d{4},/.test(l))
      .map((l) => {
        const [y, m, , v] = l.split(',');
        return {
          time: y + '-' + m.trim().padStart(2, '0'),
          value: Number(v) > 0 ? num(v) : null,
        };
      });
    if (!pts.length) throw Error('Missing CO2 observations');
    return observations(
      chart(
        'Mauna Loa monthly mean CO₂',
        'ppm',
        'NOAA Global Monitoring Laboratory',
        url,
        pts,
      ),
      'Monthly mean on the NOAA CO₂ scale. NOAA may revise recent observations.',
    );
  },
  async species({ q }) {
    const data = await json(
      address('https://api.gbif.org/v1/species/search', { q, limit: 20 }),
    );
    return result(
      rows(data.results).map((p) =>
        record(
          'GBIF',
          p.scientificName || p.canonicalName,
          'https://www.gbif.org/species/' + p.key,
          {
            Rank: p.rank,
            Kingdom: p.kingdom,
            Family: p.family,
            Classification: p.taxonomicStatus,
            'Common names': p.vernacularNames
              ?.slice(0, 4)
              .map((n: { vernacularName: string }) => n.vernacularName)
              .join(', '),
          },
        ),
      ),
    );
  },
  async crops({ q }) {
    const data = await json(
      address('https://agrovoc.fao.org/browse/rest/v1/agrovoc/search', {
        query: (q || 'crop') + '*',
        lang: 'en',
      }),
    );
    return result(
      rows(data.results).map((p) =>
        record(
          'FAO AGROVOC',
          p.prefLabel,
          'https://agrovoc.fao.org/browse/agrovoc/en/page/' +
            encodeURIComponent(p.localname),
          {
            'Concept ID': p.localname,
            'Matched term': p.altLabel || p.prefLabel,
            Language: p.lang,
            Thesaurus: 'AGROVOC',
          },
          {
            links: [
              {
                name: 'Concept data',
                url: address(
                  'https://agrovoc.fao.org/browse/rest/v1/agrovoc/data',
                  { uri: p.uri, format: 'application/ld+json' },
                ),
              },
            ],
          },
        ),
      ),
    );
  },
  async power({ zone }) {
    const api = address('https://api.energy-charts.info/price', { bzn: zone }),
      d = await json(api);
    const points = rows(d.unix_seconds).map((ts, i) => ({
      time: iso(ts)!,
      value: num(d.price[i]),
    }));
    return observations(
      chart(
        zone + ' wholesale day-ahead electricity',
        d.unit || 'EUR/MWh',
        'Fraunhofer ISE · Energy-Charts',
        api,
        points,
      ),
      d.license_info,
    );
  },
  async generation() {
    const url = 'https://api.carbonintensity.org.uk/generation',
      p = (await json(url)).data;
    return result(
      rows(p.generationmix).map((g) =>
        record(
          'National Energy System Operator',
          g.fuel,
          url,
          { 'Share of GB generation': g.perc + '%', From: p.from, Until: p.to },
          { date: p.from, dateLabel: 'Interval start' },
        ),
      ),
    );
  },
};
