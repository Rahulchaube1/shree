import {
  address,
  chart,
  doc,
  iso,
  json,
  longCache,
  num,
  number,
  record,
  response,
  result,
  rows,
} from './source';
import type { Row } from './source';
import type { Lookup, Values } from './types';

type Place = { name: string; lat: number; lon: number };
const distance = (a: number, b: number, c: number, d: number) => {
  const rad = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((c - a) * rad) / 2) ** 2 +
            Math.cos(a * rad) *
              Math.cos(c * rad) *
              Math.sin(((d - b) * rad) / 2) ** 2,
        ),
      ),
    )
  );
};
export async function locate(
  place: string,
  region = '',
): Promise<Place | undefined> {
  const geo = await longCache(
    'geocode:' + place.toLowerCase() + ':' + region,
    async () => {
      const d = await json(
        address('https://geocoding-api.open-meteo.com/v1/search', {
          name: place,
          countryCode: region,
          count: 8,
        }),
      );
      const p = (d.results || []).find(
        (x: Row) => !region || x.country_code === region,
      );
      return p
        ? {
            name: [p.name, p.admin1, p.country]
              .filter((x, i, a) => x && a.indexOf(x) === i)
              .join(', '),
            lat: p.latitude,
            lon: p.longitude,
          }
        : null;
    },
  );
  return geo.value || undefined;
}
const unmatched = () =>
  result([], 'No matching location. Try a nearby city or its local spelling.');
function venues(hotel: boolean): Lookup {
  return async (v) => {
    const g = await locate(v.place);
    if (!g) return unmatched();
    const type = hotel ? 'hotel' : 'restaurant',
      u = address('https://photon.komoot.io/api/', {
        q: (v.q || type) + ' ' + v.place,
        lat: g.lat,
        lon: g.lon,
        osm_tag: hotel ? 'tourism:hotel' : 'amenity:restaurant',
        limit: 30,
      });
    const d = await json(u);
    return result(
      rows(d.features)
        .filter((r) => {
          const [x, y] = r.geometry.coordinates;
          return (
            r.properties.osm_value === type && distance(g.lat, g.lon, y, x) < 50
          );
        })
        .map((r) => {
          const p = r.properties,
            [x, y] = r.geometry.coordinates;
          const path = (
            { N: 'node', W: 'way', R: 'relation' } as Record<string, string>
          )[p.osm_type];
          return record(
            'OpenStreetMap contributors · Photon',
            p.name,
            'https://www.openstreetmap.org/' + path + '/' + p.osm_id,
            {
              Address: [p.housenumber, p.street, p.city, p.postcode, p.country]
                .filter(Boolean)
                .join(', '),
              'Distance from city centre':
                number(distance(g.lat, g.lon, y, x), 1) + ' km',
              Coordinates: y.toFixed(4) + ', ' + x.toFixed(4),
            },
            {
              links: hotel
                ? [
                    {
                      name: 'Check availability for these dates',
                      url: address(
                        'https://www.booking.com/searchresults.html',
                        {
                          ss: p.name + ' ' + v.place,
                          checkin: v.arrival,
                          checkout: v.leave,
                        },
                      ),
                    },
                  ]
                : undefined,
            },
          );
        }),
      g.name + ' · mapped venues within 50 km of the city centre.',
    );
  };
}
function bookingLinks(v: Values) {
  const route =
    v.from +
    ' to ' +
    v.to +
    ' on ' +
    v.depart +
    (v.return ? ' returning ' + v.return : '');
  const compact = (s: string) => s.replaceAll('-', '').slice(2);
  return [
    {
      name: 'Check Google Flights',
      url: address('https://www.google.com/travel/flights', {
        q: 'Flights from ' + route,
      }),
    },
    {
      name: 'Check Skyscanner',
      url:
        'https://www.skyscanner.net/transport/flights/' +
        v.from.toLowerCase() +
        '/' +
        v.to.toLowerCase() +
        '/' +
        compact(v.depart) +
        '/' +
        (v.return ? compact(v.return) + '/' : ''),
    },
  ];
}
async function offers(v: Values) {
  const client = process.env.AMADEUS_CLIENT_ID,
    secret = process.env.AMADEUS_CLIENT_SECRET;
  if (!client || !secret) return null;
  const host = 'https://api.amadeus.com';
  const auth = await json(host + '/v1/security/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: client,
      client_secret: secret,
    }),
  });
  const data = await json(
    address(host + '/v2/shopping/flight-offers', {
      originLocationCode: v.from,
      destinationLocationCode: v.to,
      departureDate: v.depart,
      returnDate: v.return,
      adults: 1,
      max: 12,
    }),
    { headers: { Authorization: 'Bearer ' + auth.access_token } },
  );
  return rows(data.data).map((f) => {
    const it = f.itineraries?.[0],
      legs = it?.segments || [],
      carriers = data.dictionaries?.carriers || {};
    return record(
      'Amadeus',
      legs.map((s: Row) => s.carrierCode + s.number).join(' → '),
      bookingLinks(v)[0].url,
      {
        Route: v.from + ' → ' + v.to,
        Carrier: carriers[legs[0]?.carrierCode],
        Total: f.price?.currency + ' ' + f.price?.grandTotal,
        Stops: Math.max(0, legs.length - 1),
        Duration: it?.duration,
        'Bookable seats': f.numberOfBookableSeats,
        Departure: legs[0]?.departure?.at,
      },
      { id: f.id, links: bookingLinks(v) },
    );
  });
}
async function routeFlights(v: Values, origin: Row, destination: Row) {
  const slug = (s: string) =>
    s
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  const path = [
    slug(origin.city),
    slug(destination.city),
    'flights',
    v.from.toLowerCase(),
    v.to.toLowerCase(),
  ].join('-');
  const url = 'https://www.airportia.com/route/' + path + '/';
  const d = await doc(url),
    table = d.querySelector('table.numbers');
  if (!table) return [];
  return Array.from(table.querySelectorAll('tr'))
    .flatMap((tr) => {
      const cells = Array.from(tr.querySelectorAll('td')).map(
          (c) => c.textContent?.trim() || '',
        ),
        a = tr.querySelector('a.num'),
        day = Date.parse(cells[2] + ' UTC');
      if (
        !a ||
        !Number.isFinite(day) ||
        new Date(day).toISOString().slice(0, 10) !== v.depart
      )
        return [];
      return [
        record(
          'Airportia',
          cells[0] + ' · ' + cells[1],
          new URL(a.getAttribute('href')!, url).href,
          {
            Route: v.from + ' → ' + v.to,
            Carrier: cells[1],
            'Departure (origin local)': cells[3],
            'Arrival (destination local)': cells[4],
          },
          {
            date: v.depart,
            dateLabel: 'Route listing for',
            links: [{ name: 'Route board', url }, ...bookingLinks(v)],
          },
        ),
      ];
    })
    .slice(0, 16);
}
export const places: Record<string, Lookup> = {
  hotels: venues(true),
  restaurants: venues(false),
  async forecast({ place, region, unit }) {
    const g = await locate(place, region);
    if (!g) return unmatched();
    const url = address(
        'https://api.met.no/weatherapi/locationforecast/2.0/compact',
        { lat: g.lat.toFixed(3), lon: g.lon.toFixed(3) },
      ),
      p = (await json(url)).properties;
    const series = rows(p.timeseries),
      imperial = unit === 'imperial',
      temp = (n: unknown) =>
        num(n) === null
          ? null
          : imperial
            ? (Number(n) * 9) / 5 + 32
            : Number(n),
      deg = imperial ? '°F' : '°C';
    return {
      ...result(
        series.slice(0, 36).map((t) => {
          const d = t.data.instant.details,
            h = t.data.next_1_hours || t.data.next_6_hours;
          return record(
            'MET Norway',
            g.name,
            url,
            {
              'Air temperature':
                temp(d.air_temperature) === null
                  ? null
                  : number(temp(d.air_temperature)!) + deg,
              Conditions: h?.summary?.symbol_code
                ?.replace(/_(day|night|polartwilight)$/, '')
                .replaceAll('_', ' '),
              'Relative humidity':
                d.relative_humidity != null ? d.relative_humidity + '%' : null,
              Wind:
                d.wind_speed == null
                  ? null
                  : number(d.wind_speed * (imperial ? 2.23694 : 1)) +
                    (imperial ? ' mph' : ' m/s'),
              'Forecast issued': p.meta.updated_at,
            },
            { id: t.time, date: t.time, dateLabel: 'Forecast for' },
          );
        }),
        g.name + ' · model issued ' + p.meta.updated_at + '.',
      ),
      series: chart(
        'Air temperature · ' + g.name,
        deg,
        'MET Norway',
        url,
        series.map((t) => ({
          time: t.time,
          value: temp(t.data.instant.details.air_temperature),
        })),
      ),
    };
  },
  async satellite({ place, region, day }) {
    const g = await locate(place, region);
    if (!g) return unmatched();
    if (Math.abs(g.lat) > 85)
      return result(
        [],
        'This map projection covers latitudes within 85° of the equator.',
      );
    const z = 5,
      n = 2 ** z,
      x = Math.floor(((g.lon + 180) / 360) * n),
      y = Math.floor(
        ((1 - Math.asinh(Math.tan((g.lat * Math.PI) / 180)) / Math.PI) * n) / 2,
      );
    const image =
      'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/' +
      day +
      '/GoogleMapsCompatible_Level9/' +
      z +
      '/' +
      y +
      '/' +
      x +
      '.jpg';
    const r = await response(image, { method: 'HEAD' });
    if (!r.headers.get('content-type')?.startsWith('image/'))
      throw Error('Missing satellite imagery');
    const url = address('https://worldview.earthdata.nasa.gov/', {
      v: [g.lon - 4, g.lat - 3, g.lon + 4, g.lat + 3].join(','),
      t: day,
      l: 'MODIS_Terra_CorrectedReflectance_TrueColor',
    });
    return result([
      record(
        'NASA Earthdata · GIBS',
        g.name,
        url,
        {
          Instrument: 'Terra MODIS',
          Layer: 'Corrected reflectance · true colour',
          Coordinates: g.lat + ', ' + g.lon,
        },
        {
          image,
          date: day,
          dateLabel: 'Imagery requested for',
          links: [{ name: 'Original satellite tile', url: image }],
        },
      ),
    ]);
  },
  async destinations({ q }) {
    const data = await json(
      address('https://api.wikimedia.org/core/v1/wikivoyage/en/search/page', {
        q,
        limit: 16,
      }),
    );
    return result(
      rows(data.pages).map((p) =>
        record(
          'Wikivoyage',
          p.title,
          'https://en.wikivoyage.org/wiki/' + encodeURIComponent(p.key),
          { Guide: p.description },
          {
            description: p.excerpt,
            image: p.thumbnail?.url?.replace(/^\/\//, 'https://'),
          },
        ),
      ),
    );
  },
  async flights(v) {
    const table = await longCache('airports-iata', async () => {
      const raw = await json(
        'https://raw.githubusercontent.com/mwgg/Airports/master/airports.json',
      );
      return Object.fromEntries(
        Object.values(raw)
          .filter((a: any) => a.iata)
          .map((a: any) => [a.iata, a]),
      );
    });
    const a = table.value[v.from],
      b = table.value[v.to];
    if (!a || !b)
      return result(
        [],
        'An airport code could not be matched to the airport directory.',
      );
    const links = bookingLinks(v),
      item = record(
        'Airports directory',
        a.iata + ' → ' + b.iata,
        'https://github.com/mwgg/Airports',
        {
          'Departure airport': a.name + ', ' + a.country,
          'Arrival airport': b.name + ', ' + b.country,
          'Great-circle distance':
            number(distance(a.lat, a.lon, b.lat, b.lon), 0) + ' km',
          Departure: v.depart,
          Return: v.return,
        },
        { links },
      );
    const [offerCheck, board] = await Promise.allSettled([
      offers(v),
      routeFlights(v, a, b),
    ]);
    const fares = offerCheck.status === 'fulfilled' ? offerCheck.value : null,
      activity = board.status === 'fulfilled' ? board.value : [];
    const note = fares?.length
      ? 'Fares are quoted for one adult. Confirm the final price and availability with the booking provider.'
      : 'Open a booking provider for current fares and seat availability.';
    return result(
      [item, ...(fares || []), ...activity],
      note +
        (activity.length
          ? ' Airportia lists these flights on the selected departure date.'
          : board.status === 'rejected'
            ? ' The route board could not be checked.'
            : ' No matching dated route-board entries were returned.'),
    );
  },
  async airtraffic({ airspace }) {
    const areas: Record<string, number[]> = {
      london: [50, -3, 53, 1],
      paris: [48, 1, 50, 4],
      newyork: [40, -75, 42, -72],
      delhi: [27, 76, 30, 79],
      sydney: [-35, 150, -33, 152],
    };
    const [lamin, lomin, lamax, lomax] = areas[airspace],
      data = await json(
        address('https://opensky-network.org/api/states/all', {
          lamin,
          lomin,
          lamax,
          lomax,
        }),
      );
    return result(
      (data.states || [])
        .filter((s: unknown[]) => s[1])
        .map((s: any[]) =>
          record(
            'OpenSky Network',
            String(s[1]).trim(),
            'https://opensky-network.org/aircraft-profile?icao24=' + s[0],
            {
              'Registration country': s[2],
              Movement: s[8] ? 'On ground' : 'Airborne',
              'Reported altitude (m)': s[7],
              'Ground speed (m/s)': s[9],
            },
            { date: iso(s[4]), dateLabel: 'Last contact' },
          ),
        ),
      iso(data.time) ? 'OpenSky snapshot ' + iso(data.time) + '.' : '',
    );
  },
};
