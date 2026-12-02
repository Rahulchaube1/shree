import { childrenAges, partyText, singleEconomy } from './travel/explore-types';
import { airports, carrier, publicAirfares } from './travel/flights';
import {
  address,
  chart,
  doc,
  iso,
  json,
  num,
  number,
  record,
  response,
  result,
  rows,
} from './source';
import type { Row } from './source';
import type { FareSource, FlightLeg, Lookup, Values } from './types';
import { locate, distance } from './travel/location';
export { locate } from './travel/location';
import { nearby } from './travel/arrival';
import { partnerFares } from './travel/partner-fares';
import { minutesFor } from './travel/flight-sources';

const unmatched = () =>
  result([], 'No matching location. Try a nearby city or its local spelling.');
function venues(hotel: boolean): Lookup {
  return async (v) => {
    const g = await locate(v.place);
    if (!g) return unmatched();
    const type = hotel ? v.stay || 'hotel' : 'restaurant',
      u = address('https://photon.komoot.io/api/', {
        q: (v.q || type) + ' ' + v.place,
        lat: g.lat,
        lon: g.lon,
        osm_tag: hotel ? 'tourism:' + type : 'amenity:restaurant',
        limit: 30,
      });
    const d = await json(u);
    const records = result(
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
    if (!hotel) return records;
    const pins = records.items.flatMap((p) => {
      const coordinates = p.facts.find((f) => f.label === 'Coordinates')?.value;
      if (!coordinates) return [];
      const [lat, lon] = coordinates.split(',').map(Number);
      return Number.isFinite(lat) && Number.isFinite(lon)
        ? [{ lat, lon, label: p.title }]
        : [];
    });
    return {
      ...records,
      map: {
        title: 'Mapped accommodation near ' + g.name,
        pins: pins.length ? pins : [{ lat: g.lat, lon: g.lon, label: g.name }],
      },
    };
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
      name: 'Search KAYAK',
      url:
        'https://www.kayak.co.in/flights/' +
        v.from +
        '-' +
        v.to +
        '/' +
        v.depart +
        (v.return ? '/' + v.return : '') +
        (Number(v.adults) > 1 ? '/' + v.adults + 'adults' : '') +
        (v.ages ? '/children-' + v.ages.split(',').join('-') : '') +
        '?sort=price_a&fs=cabin=' +
        ({ economy: 'e', premiumeconomy: 'p', business: 'b', first: 'f' }[
          v.cabin as 'economy'
        ] || 'e'),
    },
    {
      name: 'Check Google Flights',
      url: address('https://www.google.com/travel/flights', {
        q:
          'Flights from ' +
          route +
          ' for ' +
          partyText(v) +
          (v.ages ? ' ages ' + v.ages : ''),
      }),
    },
    {
      name: 'Check Skyscanner',
      url:
        'https://www.skyscanner.co.in/transport/flights/' +
        v.from.toLowerCase() +
        '/' +
        v.to.toLowerCase() +
        '/' +
        compact(v.depart) +
        '/' +
        (v.return ? compact(v.return) + '/' : '') +
        '?' +
        new URLSearchParams({
          adultsv2: v.adults || '1',
          cabinclass: v.cabin || 'economy',
          ...(v.ages ? { childrenv2: v.ages } : {}),
        }),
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
      adults:
        Number(v.adults || 1) +
        childrenAges(v.ages).filter((a) => a >= 12).length,
      children:
        childrenAges(v.ages).filter((a) => a >= 2 && a < 12).length ||
        undefined,
      infants: childrenAges(v.ages).filter((a) => a < 2).length || undefined,
      travelClass: (
        {
          economy: 'ECONOMY',
          premiumeconomy: 'PREMIUM_ECONOMY',
          business: 'BUSINESS',
          first: 'FIRST',
        } as Record<string, string>
      )[v.cabin || 'economy'],
      max: 250,
    }),
    { headers: { Authorization: 'Bearer ' + auth.access_token } },
  );
  const readLeg = (it: Row, from: string, to: string): FlightLeg => {
    const segments = rows(it.segments).map((s) => ({
      from: s.departure?.iataCode,
      to: s.arrival?.iataCode,
      number: s.carrierCode + ' ' + s.number,
      departs: s.departure?.at,
      arrives: s.arrival?.at,
      operatedBy:
        data.dictionaries?.carriers?.[s.operating?.carrierCode] ||
        s.operating?.carrierCode,
    }));
    return {
      from: segments[0].from || from,
      to: segments.at(-1)!.to || to,
      departs: segments[0].departs,
      arrives: segments.at(-1)!.arrives,
      minutes: minutesFor(it.duration),
      stops:
        segments.length -
        1 +
        it.segments.reduce(
          (sum: number, s: Row) => sum + (Number(s.numberOfStops) || 0),
          0,
        ),
      segments,
    };
  };
  return rows(data.data)
    .filter((f) => {
      const legs = f.itineraries?.[0]?.segments || [];
      const start = legs[0]?.departure,
        end = legs.at(-1)?.arrival;
      if (
        !start?.at ||
        start.at.slice(0, 10) !== v.depart ||
        (start.iataCode && start.iataCode !== v.from) ||
        (end?.iataCode && end.iataCode !== v.to)
      )
        return false;
      const back = f.itineraries?.[1]?.segments || [];
      return v.return
        ? back[0]?.departure?.at?.slice(0, 10) === v.return &&
            back[0]?.departure?.iataCode === v.to &&
            back.at(-1)?.arrival?.iataCode === v.from
        : !back.length;
    })
    .map((f) => {
      const it = f.itineraries?.[0],
        legs = it?.segments || [],
        carriers = data.dictionaries?.carriers || {};
      return record(
        'Amadeus',
        legs.map((s: Row) => s.carrierCode + s.number).join(' → '),
        'https://developers.amadeus.com/self-service/category/flights/api-doc/flight-offers-search',
        {
          Route: v.from + ' → ' + v.to,
          Carrier: carriers[legs[0]?.carrierCode],
          Total: f.price?.currency + ' ' + f.price?.grandTotal,
          Stops: Math.max(0, legs.length - 1),
          Duration: it?.duration,
          'Bookable seats': f.numberOfBookableSeats,
          Departure: legs[0]?.departure?.at,
        },
        {
          id: [
            v.depart,
            v.return,
            ...f.itineraries.flatMap((x: Row) =>
              x.segments.map((s: Row) =>
                [s.carrierCode, s.number, s.departure.at].join('/'),
              ),
            ),
            ...(f.travelerPricings?.flatMap(
              (t: Row) =>
                t.fareDetailsBySegment?.map((d: Row) => d.fareBasis) || [],
            ) || []),
          ].join('|'),
          flight: {
            outbound: readLeg(it, v.from, v.to),
            inbound: f.itineraries[1]
              ? readLeg(f.itineraries[1], v.to, v.from)
              : undefined,
            cabin: f.travelerPricings?.[0]?.fareDetailsBySegment?.[0]?.cabin,
          },
          links: bookingLinks(v),
          carrier: carrier(
            legs[0]?.carrierCode,
            carriers[legs[0]?.carrierCode],
          ),
          fare:
            (num(f.price?.grandTotal) ?? 0) > 0 &&
            /^[A-Z]{3}$/.test(f.price?.currency)
              ? {
                  amount: Number(f.price.grandTotal),
                  currency: f.price.currency,
                  seller: 'Amadeus inventory',
                  kind: 'quote',
                  route: v.from + ' → ' + v.to,
                  departure: v.depart,
                  returnDate: v.return || undefined,
                }
              : undefined,
        },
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
  return Array.from(table.querySelectorAll('tr')).flatMap((tr) => {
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
          carrier: carrier(cells[0]?.replace(/\s/g, '').slice(0, 2), cells[1]),
          links: [{ name: 'Route board', url }, ...bookingLinks(v)],
        },
      ),
    ];
  });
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
    const table = await airports();
    const a = table[v.from],
      b = table[v.to];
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
        { links, verifiable: false },
      );
    const [
      offerCheck,
      board,
      listed,
      partner,
      originAirports,
      arrivalAirports,
    ] = await Promise.allSettled([
      offers(v),
      routeFlights(v, a, b),
      singleEconomy(v)
        ? publicAirfares(v, a, b)
        : Promise.resolve({
            items: [],
            sources: [],
            otherDates: [],
            failed: false,
          }),
      partnerFares(v),
      a.iata ? nearby(a.country, a.lat, a.lon, a.iata) : [],
      b.iata ? nearby(b.country, b.lat, b.lon, b.iata) : [],
    ]);
    const fares = offerCheck.status === 'fulfilled' ? offerCheck.value : null,
      activity = board.status === 'fulfilled' ? board.value : [];
    const published = listed.status === 'fulfilled' ? listed.value.items : [];
    const live = fares || [];
    const partnerReply = partner.status === 'fulfilled' ? partner.value : null;
    const items = [
      item,
      ...live,
      ...published,
      ...(partnerReply?.items || []),
      ...activity,
    ];
    const sources: FareSource[] =
      listed.status === 'fulfilled' ? listed.value.sources : [];
    if (partnerReply) sources.push(partnerReply.source);
    else if (partner.status === 'rejected')
      sources.push({
        name: 'Skyscanner partner inventory',
        count: 0,
        status: 'unavailable',
      });
    if (offerCheck.status === 'rejected' || fares !== null)
      sources.push({
        name: 'Amadeus inventory',
        count: live.filter((p) => p.fare).length,
        status:
          offerCheck.status === 'rejected'
            ? 'unavailable'
            : live.some((p) => p.fare)
              ? 'returned'
              : 'empty',
      });
    return {
      ...result(
        items,
        partyText(v) +
          '. Exact airports and travel dates. Published starting prices and inventory quotes can change. Confirm baggage, taxes and the final total at checkout.' +
          (board.status === 'rejected'
            ? ' The dated route board is unavailable.'
            : ''),
        items.length,
      ),
      fareSources: sources,
      otherDates: listed.status === 'fulfilled' ? listed.value.otherDates : [],
      alternatives: {
        from: originAirports.status === 'fulfilled' ? originAirports.value : [],
        to: arrivalAirports.status === 'fulfilled' ? arrivalAirports.value : [],
      },
      map: {
        title: 'Route airports',
        route: true,
        pins: [a, b].map((p) => ({
          lat: p.lat,
          lon: p.lon,
          label: p.iata + ' · ' + p.name,
        })),
      },
      resources: links,
    };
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
