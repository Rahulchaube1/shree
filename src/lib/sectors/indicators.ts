import {
  address,
  body,
  chart,
  json,
  num,
  record,
  result,
  rows,
} from './source';
import { observations, observationsDesk } from './observations';
import { locate } from './places';
import type { Lookup } from './types';

const benchmarks: Record<string, [string, string, string]> = {
  MORTGAGE30US: ['30-year fixed mortgage average', '%', 'Freddie Mac via FRED'],
  MORTGAGE15US: ['15-year fixed mortgage average', '%', 'Freddie Mac via FRED'],
  PMAIZMTUSDM: ['Global maize price', 'USD per metric tonne', 'IMF via FRED'],
  PWHEAMTUSDM: ['Global wheat price', 'USD per metric tonne', 'IMF via FRED'],
  PSOYBUSDM: ['Global soybean price', 'USD per metric tonne', 'IMF via FRED'],
  PRICENPQUSDM: ['Global rice price (Thai 5%)', 'USD per metric tonne', 'IMF via FRED'],
  PCOFFOTMUSDM: ['Global Arabica coffee price', 'US cents per pound', 'IMF via FRED'],
  PSUGAISAUSDM: ['Global sugar price (ISA)', 'US cents per pound', 'IMF via FRED'],
  PCOCOUSDM: ['Global cocoa price', 'USD per metric tonne', 'IMF via FRED'],
  GASREGW: [
    'US regular gasoline retail price',
    'USD per gallon',
    'US EIA via FRED',
  ],
  DCOILBRENTEU: [
    'Brent crude oil spot price',
    'USD per barrel',
    'US EIA via FRED',
  ],
  DHHNGSP: [
    'Henry Hub natural gas spot price',
    'USD per million Btu',
    'US EIA via FRED',
  ],
};
const history: Lookup = async ({ series, period }) => {
  const [name, unit, source] = benchmarks[series],
    url = 'https://fred.stlouisfed.org/series/' + series;
  const raw = await body(
    address('https://fred.stlouisfed.org/graph/fredgraph.csv', { id: series }),
  );
  const [header, ...lines] = raw.trim().split(/\r?\n/);
  if (header.split(',')[1] !== series) throw Error('Unexpected series');
  const start = new Date();
  start.setUTCFullYear(start.getUTCFullYear() - Number(period));
  const cutoff = start.toISOString().slice(0, 10);
  const points = lines.flatMap((line) => {
    const [time, v] = line.split(',');
    return time >= cutoff ? [{ time, value: num(v) }] : [];
  });
  return observations(chart(name, unit, source, url, points));
};
const metricNames: Record<string, string> = {
  european_aqi: 'European AQI',
  pm2_5: 'PM2.5',
  pm10: 'PM10',
  ozone: 'Ozone',
};
export const indicators: Record<string, Lookup> = {
  async attainment(v) {
    const dataset = await observationsDesk.macro(v);
    return {
      ...dataset,
      items: dataset.items.map((p) => ({
        ...p,
        url: address(
          'https://api.worldbank.org/v2/country/' +
            v.country +
            '/indicator/' +
            v.indicator,
          { date: p.date, format: 'json' },
        ),
        links: [{ name: 'World Bank country chart', url: p.url }],
      })),
    };
  },
  mortgages: history,
  'staple-prices': history,
  'fuel-prices': history,
  async 'public-debt'({ days }) {
    const url =
      'https://fiscaldata.treasury.gov/datasets/debt-to-the-penny/debt-to-the-penny';
    const d = await json(
      address(
        'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny',
        { sort: '-record_date', 'page[size]': days },
      ),
    );
    const points = rows(d.data);
    return {
      ...result(
        points.map((p) =>
          record(
            'US Treasury Fiscal Data',
            'Federal debt outstanding',
            url,
            {
              'Total outstanding (USD)': p.tot_pub_debt_out_amt,
              'Held by the public (USD)': p.debt_held_public_amt,
              'Intragovernmental (USD)': p.intragov_hold_amt,
            },
            {
              id: p.record_date,
              date: p.record_date,
              dateLabel: 'Record date',
            },
          ),
        ),
      ),
      series: chart(
        'US federal debt outstanding',
        'trillion USD',
        'US Treasury Fiscal Data',
        url,
        points.map((p) => ({
          time: p.record_date,
          value:
            num(p.tot_pub_debt_out_amt) === null
              ? null
              : Number(p.tot_pub_debt_out_amt) / 1e12,
        })),
      ),
    };
  },
  async 'air-quality'({ place, region, measure }) {
    const city = await locate(place, region);
    if (!city) return result([], 'No location matched this city and country.');
    const url = address(
      'https://air-quality-api.open-meteo.com/v1/air-quality',
      {
        latitude: city.lat,
        longitude: city.lon,
        hourly: Object.keys(metricNames).join(','),
        timezone: 'GMT',
        forecast_days: 3,
      },
    );
    const d = await json(url),
      h = d.hourly;
    if (!Array.isArray(h?.time) || !Array.isArray(h[measure]))
      throw Error('Missing hourly forecast');
    const hour = new Date().toISOString().slice(0, 13);
    const points = (h.time as string[])
      .map((t, i) => ({ time: t + 'Z', value: num(h[measure][i]), i }))
      .filter((p) => p.time.slice(0, 13) >= hour);
    return {
      ...result(
        points.map(({ time, i }) =>
          record(
            'CAMS via Open-Meteo',
            city.name + ' · ' + metricNames[measure],
            url,
            {
              ...Object.fromEntries(
                [
                  measure,
                  ...Object.keys(metricNames).filter((k) => k !== measure),
                ].map((k) => [
                  k === 'european_aqi'
                    ? 'European AQI'
                    : metricNames[k] + ' (' + d.hourly_units[k] + ')',
                  num(h[k][i]),
                ]),
              ),
              'Grid coordinates': d.latitude + ', ' + d.longitude,
            },
            { id: time, date: time, dateLabel: 'Forecast hour (UTC)' },
          ),
        ),
      ),
      series: chart(
        city.name + ' · ' + metricNames[measure],
        d.hourly_units[measure],
        'CAMS via Open-Meteo',
        url,
        points,
      ),
    };
  },
  async approaches({ days, distance }) {
    const url = 'https://ssd-api.jpl.nasa.gov/cad.api',
      p = await json(
        address(url, {
          'date-min': new Date().toISOString().slice(0, 10),
          'date-max': '+' + days,
          'dist-max': distance,
          sort: 'date',
        }),
      );
    if (String(p.count) === '0') return result([]);
    if (
      !Array.isArray(p.fields) ||
      !p.fields.includes('des') ||
      !p.fields.includes('dist')
    )
      throw Error('Missing orbit fields');
    return result(
      rows(p.data).map((values) => {
        const x = Object.fromEntries(
          p.fields.map((key: string, i: number) => [key, values[i]]),
        );
        return record(
          'NASA/JPL CNEOS',
          x.des,
          address(url, {
            des: x.des,
            'date-min': new Date((Number(x.jd) - 2440588.5) * 86400000)
              .toISOString()
              .slice(0, 10),
            'date-max': new Date((Number(x.jd) - 2440586.5) * 86400000)
              .toISOString()
              .slice(0, 10),
          }),
          {
            'Nominal distance (au)': x.dist,
            'Lower bound (au)': x.dist_min,
            'Upper bound (au)': x.dist_max,
            'Relative speed (km/s)': x.v_rel,
            'Time uncertainty': x.t_sigma_f,
            'Orbit solution': x.orbit_id,
          },
          { id: x.jd, date: x.cd, dateLabel: 'Predicted approach (TDB)' },
        );
      }),
    );
  },
  async 'natural-events'({ category, status }) {
    const d = await json(
      address('https://eonet.gsfc.nasa.gov/api/v3/events', {
        status,
        limit: 24,
        category: category === 'all' ? undefined : category,
      }),
    );
    return result(
      rows(d.events)
        .map((e) => {
          const recent = rows(e.geometry).sort((a, b) =>
              String(b.date).localeCompare(String(a.date)),
            )[0],
            links = rows(e.sources).map((s) => ({ name: s.id, url: s.url }));
          return record(
            'NASA EONET',
            e.title,
            e.link,
            {
              'Event ID': e.id,
              Category: e.categories
                ?.map((c: { title: string }) => c.title)
                .join(', '),
              Status: e.closed ? 'Closed' : 'Open',
              'Reported extent':
                recent?.magnitudeValue != null
                  ? [recent.magnitudeValue, recent.magnitudeUnit]
                      .filter((v) => v != null)
                      .join(' ')
                  : undefined,
              'Coordinates (lon, lat)':
                recent?.type === 'Point'
                  ? recent.coordinates.join(', ')
                  : undefined,
              'Reporting agencies': links.map((l) => l.name).join(' · '),
            },
            {
              date: recent?.date,
              dateLabel: 'Latest observation',
              description: e.description,
              links,
            },
          );
        })
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    );
  },
  async exoplanets({ method }) {
    const filter =
      method === 'all' ? '' : " where discoverymethod='" + method + "'";
    const query =
      'select top 30 pl_name,hostname,disc_year,discoverymethod,disc_facility,pl_rade,pl_orbper from pscomppars' +
      filter +
      ' order by disc_year desc,pl_name';
    const d = await json(
      address('https://exoplanetarchive.ipac.caltech.edu/TAP/sync', {
        query,
        format: 'json',
      }),
    );
    return result(
      rows(d).map((p) =>
        record(
          'NASA Exoplanet Archive',
          p.pl_name,
          address(
            'https://exoplanetarchive.ipac.caltech.edu/overview/' +
              encodeURIComponent(p.pl_name),
          ),
          {
            'Host star': p.hostname,
            'Discovery method': p.discoverymethod,
            'Discovery facility': p.disc_facility,
            'Radius (Earth radii)': num(p.pl_rade),
            'Orbital period (days)': num(p.pl_orbper),
          },
          { date: String(p.disc_year), dateLabel: 'Discovery year' },
        ),
      ),
    );
  },
};
