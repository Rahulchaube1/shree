import {
  address,
  body,
  json,
  longCache,
  record,
  result,
  type Row,
} from '../source';
import { locate, distance } from './location';
import type { AirportChoice, Lookup, RecordItem } from '../types';

function csvRows(text: string) {
  const out: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === ',' || c === '\n' || c === '\r')) {
      row.push(cell);
      cell = '';
      if (c !== ',') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        out.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    out.push(row);
  }
  return out;
}
const airportUrl = (country: string) =>
  'https://ourairports.com/countries/' + country + '/airports.csv';
export async function nearby(
  country: string,
  lat: number,
  lon: number,
  exclude = '',
): Promise<AirportChoice[]> {
  if (!/^[A-Z]{2}$/.test(country)) return [];
  const list = await longCache('scheduled-airports:' + country, async () => {
    const [header, ...lines] = csvRows(await body(airportUrl(country)));
    const key = (k: string) => header.indexOf(k);
    if (key('scheduled_service') < 0 || key('iata_code') < 0)
      throw Error('Airport directory format unavailable');
    return lines
      .filter(
        (r) =>
          r[key('iso_country')] === country &&
          ['yes', '1', 'true'].includes(
            r[key('scheduled_service')].toLowerCase(),
          ) &&
          /^[A-Z]{3}$/.test(r[key('iata_code')]) &&
          r[key('latitude_deg')] &&
          r[key('longitude_deg')],
      )
      .map((r) => ({
        iata: r[key('iata_code')],
        name: r[key('name')],
        city: r[key('municipality')],
        ident: r[key('ident')],
        lat: Number(r[key('latitude_deg')]),
        lon: Number(r[key('longitude_deg')]),
      }));
  });
  return (list.value as Omit<AirportChoice, 'km'>[])
    .filter((a) => a.iata !== exclude)
    .map((a) => ({ ...a, km: Math.round(distance(lat, lon, a.lat, a.lon)) }))
    .filter((a) => a.km <= 120)
    .sort((a, b) => a.km - b.km);
}
const countryUrl =
  'https://raw.githubusercontent.com/mledoze/countries/master/countries.json';
export const essentials: Lookup = async ({ place, region, base }) => {
  const city = await locate(place, region);
  if (!city?.country)
    return result(
      [],
      'No matching city. Try adding its two-letter country code.',
    );
  const { lat, lon, country } = city;
  const geo = address('https://geocoding-api.open-meteo.com/v1/search', {
    name: place,
    countryCode: country,
    count: 8,
  });
  const weather = address(
    'https://api.met.no/weatherapi/locationforecast/2.0/compact',
    { lat: lat.toFixed(3), lon: lon.toFixed(3) },
  );
  const [profile, forecast, ports] = await Promise.allSettled([
    longCache('travel-country-directory', () => json(countryUrl)).then((d) =>
      (d.value as Row[]).find((c) => c.cca2 === country),
    ),
    json(weather),
    nearby(country, lat, lon),
  ]);
  const items: RecordItem[] = [
    record(
      'GeoNames · Open-Meteo',
      city.name,
      geo,
      {
        Country: country,
        'Local time zone': city.zone,
        Coordinates: lat + ', ' + lon,
      },
      { verifiable: false },
    ),
  ];
  const notices: string[] = [];
  if (profile.status === 'fulfilled' && profile.value) {
    const c = profile.value,
      currencies = Object.entries(c.currencies || {}) as [string, Row][];
    const suffixes = c.idd?.suffixes || [],
      dial = suffixes.length === 1 ? c.idd.root + suffixes[0] : undefined;
    items.push(
      record(
        'Countries directory · mledoze',
        c.name.common + ' · country profile',
        countryUrl,
        {
          Region: c.subregion || c.region,
          Capital: c.capital?.join(', '),
          Languages: Object.values(c.languages || {}).join(', '),
          Currencies: currencies
            .map(([k, val]) => val.name + ' (' + k + ')')
            .join(', '),
          'International calling code': dial,
        },
        {
          verifiable: false,
          links: [
            {
              name: 'Country directory',
              url: 'https://github.com/mledoze/countries',
            },
          ],
        },
      ),
    );
    const request = currencies
      .map(([code]) => code)
      .filter((code) => code !== base);
    if (request.length) {
      const url = address('https://api.frankfurter.dev/v1/latest', {
        base,
        symbols: request.join(','),
      });
      try {
        const r = await json(url);
        const rates = request.filter(
          (ccy) =>
            r.base === base &&
            /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
            Number(r.rates?.[ccy]) > 0,
        );
        if (!rates.length) throw Error('No matching reference rate');
        for (const code of rates)
          items.push(
            record(
              'Frankfurter · reference rates',
              base + ' → ' + code,
              url,
              {
                'Reference rate':
                  '1 ' + base + ' = ' + r.rates[code] + ' ' + code,
                'Rate type':
                  'Daily reference, before card or cash exchange fees',
              },
              { date: r.date, dateLabel: 'Rate date' },
            ),
          );
      } catch {
        notices.push('A reference rate is unavailable for this currency pair.');
      }
    } else if (currencies.length)
      items.push(
        record(
          'Countries directory · mledoze',
          'Local currency matches ' + base,
          countryUrl,
          { 'Local currency': base },
          { verifiable: false },
        ),
      );
  } else notices.push('The country directory is unavailable.');
  if (forecast.status === 'fulfilled' && city.zone) {
    const p = forecast.value.properties,
      tz = new Intl.DateTimeFormat('en-CA', {
        timeZone: city.zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
    const days = new Map<string, { temps: number[]; times: string[] }>();
    for (const slot of p?.timeseries || []) {
      if (!slot.time || Date.parse(slot.time) < Date.now() - 3600000) continue;
      const temp = slot.data?.instant?.details?.air_temperature;
      if (!Number.isFinite(temp)) continue;
      const date = tz.format(new Date(slot.time));
      if (!days.has(date) && days.size === 3) break;
      const d = days.get(date) || { temps: [], times: [] };
      d.temps.push(temp);
      d.times.push(slot.time);
      days.set(date, d);
    }
    for (const [day, d] of days)
      items.push(
        record(
          'MET Norway',
          city.name + ' · ' + day,
          weather,
          {
            'Forecast range':
              Math.min(...d.temps) + ' to ' + Math.max(...d.temps) + ' °C',
            'Forecast observations': d.temps.length,
            'Local time zone': city.zone,
            'Forecast issued': p.meta?.updated_at,
          },
          { id: day, date: d.times[0], dateLabel: 'First forecast hour' },
        ),
      );
  } else notices.push('The local forecast is unavailable.');
  const list = ports.status === 'fulfilled' ? ports.value : [];
  if (ports.status === 'rejected')
    notices.push('The scheduled-airport directory is unavailable.');
  for (const a of list)
    items.push(
      record(
        'OurAirports',
        a.iata + ' · ' + a.name,
        'https://ourairports.com/airports/' + encodeURIComponent(a.ident) + '/',
        {
          'Scheduled service': 'Listed by OurAirports',
          'Distance from city centre': a.km + ' km in a straight line',
          Municipality: a.city,
        },
        { verifiable: false },
      ),
    );
  return {
    ...result(
      items,
      city.name +
        '. Weather uses local calendar days. Reference rates follow their published business dates. ' +
        notices.join(' '),
      items.length,
    ),
    localZone: city.zone,
    map: {
      title: 'Arrival area · ' + city.name,
      pins: [
        { lat, lon, label: city.name },
        ...list.map((a) => ({
          lat: a.lat,
          lon: a.lon,
          label: a.iata + ' · ' + a.name,
          detail: a.km + ' km from centre',
        })),
      ],
    },
    resources: [
      {
        name: 'Foreign travel checklist · GOV.UK',
        url: 'https://www.gov.uk/guidance/foreign-travel-checklist',
      },
      {
        name: 'Entry and safety advice · GOV.UK',
        url: 'https://www.gov.uk/foreign-travel-advice',
      },
      {
        name: 'Open city map',
        url:
          'https://www.openstreetmap.org/?mlat=' +
          lat +
          '&mlon=' +
          lon +
          '#map=12/' +
          lat +
          '/' +
          lon,
      },
    ],
  };
};
