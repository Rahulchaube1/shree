import { carrierCodes, carrier, priceRecord } from './fare-record';
export { carrier } from './fare-record';
import {
  minutesFor,
  indexedFares,
  easyFares,
  makeFares,
} from './flight-sources';
import {
  address,
  body,
  chart,
  doc,
  json,
  longCache,
  record,
  result,
  rows,
  type Row,
} from '../source';
import type { FareSource, Lookup, RecordItem, Results, Values } from '../types';

export async function airports(): Promise<Record<string, Row>> {
  const directory = await longCache('airports-iata', async () => {
    const raw = await json(
      'https://raw.githubusercontent.com/mwgg/Airports/master/airports.json',
    );
    return Object.fromEntries(
      Object.values(raw)
        .filter((a: any) => a.iata)
        .map((a: any) => [a.iata, a]),
    );
  });
  return directory.value;
}
const europeanNetwork = new Set(
  'AL AT BA BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IL IT JO LT LU LV MA ME MK MT NL NO PL PT RO RS SE SI SK TN TR'.split(
    ' ',
  ),
);
const indianCities: Record<string, string> = {
  DEL: 'new_delhi',
  BOM: 'mumbai',
  BLR: 'bangalore',
  HYD: 'hyderabad',
  MAA: 'chennai',
  CCU: 'kolkata',
  GOI: 'goa',
  COK: 'cochin',
  AMD: 'ahmedabad',
  PNQ: 'pune',
  JAI: 'jaipur',
  LKO: 'lucknow',
  GAU: 'guwahati',
  IXC: 'chandigarh',
  PAT: 'patna',
  BBI: 'bhubaneswar',
  SXR: 'srinagar',
  TRV: 'thiruvananthapuram',
  NAG: 'nagpur',
  IDR: 'indore',
  VNS: 'varanasi',
  UDR: 'udaipur',
  IXR: 'ranchi',
  IXB: 'bagdogra',
  RPR: 'raipur',
  BHO: 'bhopal',
  IXJ: 'jammu',
  VTZ: 'visakhapatnam',
  MOP: 'mopa',
};
function ryanairBooking(v: Values, day: string) {
  return address('https://www.ryanair.com/gb/en/trip/flights/select', {
    adults: 1,
    teens: 0,
    children: 0,
    infants: 0,
    dateOut: day,
    isConnectedFlight: 'false',
    isReturn: 'false',
    originIata: v.from,
    destinationIata: v.to,
  });
}
async function ryanair(v: Values, month: boolean) {
  const base = 'https://www.ryanair.com/api/farfnd/v4/oneWayFares';
  if (month) {
    const url = address(base + '/' + v.from + '/' + v.to + '/cheapestPerDay', {
        outboundMonthOfDate: v.depart,
        currency: 'GBP',
      }),
      d = await json(url);
    return rows(d.outbound?.fares || [])
      .filter(
        (p) =>
          p.day?.startsWith(v.depart.slice(0, 7)) &&
          p.departureDate?.slice(0, 10) === p.day &&
          !p.soldOut &&
          !p.unavailable &&
          p.price &&
          p.day >= new Date().toISOString().slice(0, 10),
      )
      .flatMap((p) =>
        priceRecord(
          v,
          p.day,
          'Ryanair',
          url,
          p.price,
          'Ryanair · ' + p.day,
          carrier('FR', 'Ryanair'),
          {
            'Departs (local)': p.departureDate,
            'Arrives (local)': p.arrivalDate,
          },
          [{ name: 'Check with Ryanair', url: ryanairBooking(v, p.day) }],
          {
            outbound: {
              from: v.from,
              to: v.to,
              departs: p.departureDate,
              arrives: p.arrivalDate,
            },
          },
        ),
      );
  }
  const url = address(base, {
      departureAirportIataCode: v.from,
      arrivalAirportIataCode: v.to,
      outboundDepartureDateFrom: v.depart,
      outboundDepartureDateTo: v.depart,
      market: 'en-gb',
      currency: 'GBP',
    }),
    d = await json(url);
  return rows(d.fares || [])
    .map((r) => r.outbound)
    .filter(
      (p) =>
        p?.departureAirport?.iataCode === v.from &&
        p.arrivalAirport?.iataCode === v.to &&
        p.departureDate?.slice(0, 10) === v.depart &&
        p.price,
    )
    .flatMap((p) =>
      priceRecord(
        v,
        v.depart,
        'Ryanair',
        url,
        p.price,
        p.flightNumber || 'Ryanair flight',
        carrier('FR', 'Ryanair'),
        {
          'Departs (local)': p.departureDate,
          'Arrives (local)': p.arrivalDate,
          'Fare updated': Number.isFinite(p.priceUpdated)
            ? new Date(p.priceUpdated).toISOString()
            : undefined,
        },
        [{ name: 'Check with Ryanair', url: ryanairBooking(v, v.depart) }],
        {
          outbound: {
            from: v.from,
            to: v.to,
            departs: p.departureDate,
            arrives: p.arrivalDate,
            stops: p.isConnectedFlight === false ? 0 : undefined,
          },
        },
      ),
    );
}
// The publisher gives the year on its dated cheapest-day summary, and dates/weekday on each table row.
export function indiaCalendar(
  d: Document,
  v: Values,
  url: string,
  month: boolean,
) {
  const block = d.querySelector('[data-block="daily_fare_table"]');
  const anchor = block
    ?.querySelector('.df-cheapest-day-summary')
    ?.textContent?.match(/\b\d{1,2} [A-Z][a-z]{2,8} 20\d{2}\b/);
  if (!block || !anchor) return [];
  const matchesRoute = Array.from(
    d.querySelectorAll('script[type="application/ld+json"]'),
  ).some((script) => {
    try {
      const obj = JSON.parse(script.textContent || 'null');
      return (obj?.['@graph'] || [obj]).some(
        (p: Row) =>
          p?.['@type'] === 'Flight' &&
          p.departureAirport?.iataCode === v.from &&
          p.arrivalAirport?.iataCode === v.to,
      );
    } catch {
      return false;
    }
  });
  if (!matchesRoute) return [];
  const pivot = Date.parse(anchor[0] + ' 00:00:00 GMT');
  if (!Number.isFinite(pivot)) return [];
  return Array.from(block.querySelectorAll('tbody tr')).flatMap((tr) => {
    const [short, weekday, sellerAirline, cost] = Array.from(
      tr.querySelectorAll('td'),
    ).map((t) => t.textContent?.trim() || '');
    if (!short || !/^₹\s*[\d,]+(?:\.\d{1,2})?$/.test(cost || '')) return [];
    const year = new Date(pivot).getUTCFullYear();
    const stamp = [year - 1, year, year + 1]
      .map((y) => Date.parse(short + ' ' + y + ' 00:00:00 GMT'))
      .find(
        (t) =>
          Number.isFinite(t) &&
          Math.abs(t - pivot) <= 14 * 86400000 &&
          new Date(t).toUTCString().startsWith(weekday + ','),
      );
    if (stamp === undefined) return [];
    const day = new Date(stamp).toISOString().slice(0, 10);
    if (
      month
        ? !day.startsWith(v.depart.slice(0, 7)) ||
          day < new Date().toISOString().slice(0, 10)
        : day !== v.depart
    )
      return [];
    return priceRecord(
      v,
      day,
      'MakeMyTrip',
      url,
      { value: Number(cost.replace(/[₹,\s]/g, '')), currencyCode: 'INR' },
      sellerAirline + ' · ' + day,
      carrier(undefined, sellerAirline),
      { Airline: sellerAirline },
      [
        {
          name: 'Check MakeMyTrip',
          url: address('https://www.makemytrip.com/flight/search', {
            itinerary:
              v.from + '-' + v.to + '-' + day.split('-').reverse().join('/'),
            tripType: 'O',
            paxType: 'A-1_C-0_I-0',
            cabinClass: 'E',
          }),
        },
      ],
    );
  });
}
export function structuredFlights(
  html: string,
  seller: string,
  url: string,
  v: Values,
  month: boolean,
) {
  const found: RecordItem[] = [];
  const scripts = html.matchAll(
    /<script\b[^>]*\btype=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const [, text] of scripts) {
    let root;
    try {
      root = JSON.parse(text);
    } catch {
      continue;
    }
    const graph = Array.isArray(root) ? root : root?.['@graph'] || [root];
    for (const obj of graph) {
      const flights =
        obj?.['@type'] === 'ItemList'
          ? (obj.itemListElement || []).map((p: Row) => p.item)
          : [obj];
      for (const f of flights) {
        if (
          f?.['@type'] !== 'Flight' ||
          f.departureAirport?.iataCode !== v.from ||
          f.arrivalAirport?.iataCode !== v.to ||
          !f.flightNumber
        )
          continue;
        const offer = f.offers;
        let booking = url,
          day = String(f.departureTime || '').slice(0, 10);
        let inbound: Row | undefined;
        if (offer?.url) {
          try {
            const link = new URL(offer.url);
            if (
              link.protocol === 'https:' &&
              link.hostname === new URL(url).hostname
            )
              booking = link.href;
          } catch {}
        }
        if (seller === 'Trip.com') {
          if (booking === url) continue;
          const params = new URL(booking).searchParams;
          day = params.get('ddate') || '';
          if (v.return) {
            if (
              params.get('flighttype') !== 'd' ||
              params.get('rdate') !== v.return
            )
              continue;
            inbound = graph.find(
              (back: Row) =>
                back?.['@type'] === 'Flight' &&
                back.departureAirport?.iataCode === v.to &&
                back.arrivalAirport?.iataCode === v.from &&
                back.offers?.url === offer.url &&
                back.flightNumber,
            );
            if (!inbound) continue;
          } else if (params.get('flighttype') !== 's' || params.has('rdate'))
            continue;
        } else if (v.return) continue;
        const today = new Date().toISOString().slice(0, 10);
        if (
          offer?.validFrom?.slice(0, 10) > today ||
          offer?.priceValidUntil?.slice(0, 10) < today
        )
          continue;
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
          (month
            ? !day.startsWith(v.depart.slice(0, 7)) ||
              day < new Date().toISOString().slice(0, 10)
            : day !== v.depart) ||
          !offer ||
          (offer.availability &&
            !String(offer.availability).endsWith('/InStock'))
        )
          continue;
        const code = String(f.flightNumber).replace(/[ -]/g, '').slice(0, 2);
        const airlineName =
          f.provider?.name ||
          Object.keys(carrierCodes)
            .find((key) => carrierCodes[key] === code)
            ?.replace(/\b\w/g, (c) => c.toUpperCase());
        found.push(
          ...priceRecord(
            v,
            day,
            seller,
            url,
            { value: offer.price, currencyCode: offer.priceCurrency },
            String(f.flightNumber) + ' · ' + day,
            carrier(code, airlineName),
            {
              'Departs (local)':
                seller === 'Trip.com' ? undefined : f.departureTime,
              'Arrives (local)':
                seller === 'Trip.com' ? undefined : f.arrivalTime,
              'Return flight': inbound?.flightNumber,
              'Return departure date': v.return || undefined,
              'Published from': offer.validFrom,
              'Fare valid through': offer.priceValidUntil,
              Duration: f.estimatedFlightDuration,
            },
            [{ name: 'Check ' + seller, url: booking }],
            {
              outbound: {
                from: v.from,
                to: v.to,
                departs: seller === 'Trip.com' ? undefined : f.departureTime,
                arrives: seller === 'Trip.com' ? undefined : f.arrivalTime,
                minutes: minutesFor(f.estimatedFlightDuration),
                stops:
                  f.isNonstop === true || f.isNonStop === true ? 0 : undefined,
              },
              inbound: inbound
                ? {
                    from: v.to,
                    to: v.from,
                    minutes: minutesFor(inbound.estimatedFlightDuration),
                    stops: inbound.isNonstop === true ? 0 : undefined,
                  }
                : undefined,
            },
          ),
        );
      }
    }
  }
  return found;
}
const citySlugs: Record<string, string> = {
  JFK: 'new-york',
  LGA: 'new-york',
  EWR: 'new-york',
  LHR: 'london',
  LGW: 'london',
  STN: 'london',
  LTN: 'london',
  LCY: 'london',
  CDG: 'paris',
  ORY: 'paris',
  HND: 'tokyo',
  NRT: 'tokyo',
  KIX: 'osaka',
  FCO: 'rome',
  CIA: 'rome',
  BKK: 'bangkok',
  DMK: 'bangkok',
  SIN: 'singapore',
  ICN: 'seoul',
  GMP: 'seoul',
  ORD: 'chicago',
  MDW: 'chicago',
  PEK: 'beijing',
  PKX: 'beijing',
  PVG: 'shanghai',
  SHA: 'shanghai',
  YUL: 'montreal',
  YYZ: 'toronto',
  SYD: 'sydney',
  MEL: 'melbourne',
  SCL: 'santiago',
  EZE: 'buenos-aires',
  GRU: 'sao-paulo',
  MEX: 'mexico-city',
  CPT: 'cape-town',
  JNB: 'johannesburg',
};
const metroCodes: Record<string, string> = {
  JFK: 'nyc',
  EWR: 'nyc',
  LGA: 'nyc',
  LHR: 'lon',
  LGW: 'lon',
  STN: 'lon',
  LTN: 'lon',
  LCY: 'lon',
  CDG: 'par',
  ORY: 'par',
  HND: 'tyo',
  NRT: 'tyo',
  FCO: 'rom',
  CIA: 'rom',
  KIX: 'osa',
  ORD: 'chi',
  MDW: 'chi',
  ICN: 'sel',
  GMP: 'sel',
  YYZ: 'yto',
  EZE: 'bue',
  GRU: 'sao',
  PEK: 'bjs',
  PKX: 'bjs',
};
const citySlug = (p: Row) =>
  indianCities[p.iata]?.replaceAll('_', '-') ||
  citySlugs[p.iata] ||
  String(p.city || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
export async function publicAirfares(
  v: Values,
  a: Row,
  b: Row,
  month = false,
): Promise<{
  items: RecordItem[];
  failed: boolean;
  sources: FareSource[];
  otherDates: NonNullable<Results['otherDates']>;
}> {
  const from = citySlug(a),
    to = citySlug(b),
    sources: string[] = [],
    reads: Promise<RecordItem[]>[] = [];
  const publishedMonth = month || !v.return;
  function read(name: string, fn: Promise<RecordItem[]>) {
    sources.push(name);
    reads.push(fn);
  }
  if (a.iata && b.iata) {
    const url =
      'https://www.skyscanner.co.in/routes/' +
      v.from.toLowerCase() +
      '/' +
      v.to.toLowerCase() +
      '/';
    read(
      'Skyscanner',
      Promise.allSettled(
        [
          url,
          'https://www.skyscanner.co.in/flights-from/' +
            v.from.toLowerCase() +
            '/',
        ].map((page) =>
          doc(page).then((d) => indexedFares(d, v, page, publishedMonth)),
        ),
      ).then((replies) => {
        if (replies.every((r) => r.status === 'rejected'))
          throw Error('Comparison source unavailable');
        const distinct = new Map<string, RecordItem>();
        for (const r of replies)
          if (r.status === 'fulfilled')
            for (const p of r.value)
              distinct.set(
                [
                  p.title,
                  p.fare?.departure,
                  p.fare?.returnDate,
                  p.fare?.currency,
                  p.fare?.amount,
                  p.flight?.outbound.stops,
                  p.flight?.inbound?.stops,
                ].join('|'),
                p,
              );
        return [...distinct.values()];
      }),
    );
  }
  if (
    !v.return &&
    europeanNetwork.has(a.country) &&
    europeanNetwork.has(b.country)
  )
    read('Ryanair', ryanair(v, month));
  if (from.length > 1 && to.length > 1) {
    const ixigo =
      'https://www.ixigo.com/cheap-flights/' +
      from +
      '-' +
      to +
      '-' +
      v.from.toLowerCase() +
      '-' +
      v.to.toLowerCase();
    const trip =
      'https://www.trip.com/flights/' +
      (v.from === 'DEL' ? 'new-delhi' : from) +
      '-to-' +
      (v.to === 'DEL' ? 'new-delhi' : to) +
      '/airfares-' +
      (metroCodes[v.from] || v.from.toLowerCase()) +
      '-' +
      (metroCodes[v.to] || v.to.toLowerCase()) +
      '/';
    const vendors = [['Trip.com', trip]];
    if (!v.return) vendors.push(['ixigo', ixigo]);
    if (
      !v.return &&
      a.country === 'IN' &&
      b.country === 'IN' &&
      indianCities[v.from] &&
      indianCities[v.to]
    ) {
      const url =
        'https://www.makemytrip.com/flights/' +
        indianCities[v.from] +
        '-' +
        indianCities[v.to] +
        '-cheap-airtickets.html';
      read(
        'MakeMyTrip',
        doc(url).then((d) => [
          ...makeFares(d, v, url, publishedMonth),
          ...indiaCalendar(d, v, url, publishedMonth),
        ]),
      );
      const slug = (code: string) =>
        (({ DEL: 'delhi', BLR: 'bangalore' }) as Record<string, string>)[
          code
        ] || indianCities[code].replaceAll('_', '-');
      const easy =
        'https://www.easemytrip.com/flights/' +
        slug(v.from) +
        '-' +
        v.from.toLowerCase() +
        '-to-' +
        slug(v.to) +
        '-' +
        v.to.toLowerCase() +
        '/';
      read(
        'EaseMyTrip',
        doc(easy).then((d) => easyFares(d, v, easy, publishedMonth)),
      );
      vendors.push([
        'Cleartrip',
        'https://www.cleartrip.com/flight-schedule/' +
          from +
          '-' +
          to +
          '-flights.html',
      ]);
    }
    for (const [name, url] of vendors)
      read(
        name,
        body(url).then((html) =>
          structuredFlights(html, name, url, v, publishedMonth),
        ),
      );
  }
  const replies = await Promise.allSettled(reads);
  const values = replies.map((r) => (r.status === 'fulfilled' ? r.value : []));
  const matching = values.map((group) =>
    group.filter((p) => month || p.fare?.departure === v.depart),
  );
  const dates = new Map<string, NonNullable<Results['otherDates']>[number]>();
  if (!month && !v.return)
    for (const records of values)
      for (const { fare } of records) {
        if (!fare || fare.departure === v.depart || fare.returnDate) continue;
        const key = fare.currency + '|' + fare.departure,
          prior = dates.get(key);
        if (!prior || fare.amount < prior.amount)
          dates.set(key, {
            departure: fare.departure,
            seller: fare.seller,
            amount: fare.amount,
            currency: fare.currency,
          });
      }
  return {
    items: matching.flat(),
    otherDates: [...dates.values()].sort(
      (x, y) =>
        x.departure.localeCompare(y.departure) ||
        x.currency.localeCompare(y.currency),
    ),
    sources: replies.map((r, i) => ({
      name: sources[i],
      count: new Set(matching[i].map((p) => p.id)).size,
      status:
        r.status === 'rejected'
          ? 'unavailable'
          : matching[i].length
            ? 'returned'
            : 'empty',
    })),
    failed: replies.length > 0 && replies.every((r) => r.status === 'rejected'),
  };
}

export const fareCalendar: Lookup = async (v) => {
  const table = await airports(),
    a = table[v.from],
    b = table[v.to];
  if (!a || !b) return result([], 'Choose airports from the directory.');
  const { items, failed } = await publicAirfares(v, a, b, true);
  if (failed) throw Error('Fare calendar unavailable');
  const currencies = [
    ...new Set(items.flatMap((p) => (p.fare ? [p.fare.currency] : []))),
  ];
  const preference =
    a.country === 'IN'
      ? ['INR', 'USD', 'GBP']
      : europeanNetwork.has(a.country) && europeanNetwork.has(b.country)
        ? ['GBP', 'EUR', 'USD', 'INR']
        : ['USD', 'INR', 'GBP'];
  const unit =
    v.currency && v.currency !== 'auto'
      ? v.currency
      : preference.find((c) => currencies.includes(c)) || currencies[0];
  const daily = new Map<string, RecordItem>();
  for (const p of items) {
    if (p.fare?.currency !== unit) continue;
    const previous = daily.get(p.date!);
    if (!previous || p.fare!.amount < previous.fare!.amount)
      daily.set(p.date!, p);
  }
  const days = [...daily.values()].sort((x, y) =>
      x.date!.localeCompare(y.date!),
    ),
    f = days[0],
    source = [...new Set(days.map((p) => p.source))].join(' · ');
  return {
    ...result(
      days,
      'Published one-way starting fares for one adult. ' +
        (currencies.length
          ? 'Available currencies: ' + currencies.join(', ') + '. '
          : '') +
        'Blank dates have no published fare in this currency. Confirm the final price with the seller.',
    ),
    series:
      (f?.fare &&
        chart(
          'Lowest published fare by departure day',
          f.fare.currency,
          source,
          f.url,
          days.map((p) => ({ time: p.date!, value: p.fare!.amount })),
        )) ||
      undefined,
  };
};
function flightState(html: string): Row | undefined {
  const text = html.match(
    /__NEXT_DATA__\s*=\s*(\{[\s\S]*?\})\s*;\s*__NEXT_LOADED_PAGES__/,
  )?.[1];
  return text ? JSON.parse(text).props?.initialState?.flightTracker : undefined;
}
export const flightStatus: Lookup = async ({ flight, day }) => {
  const match = flight
    .toUpperCase()
    .match(/^([A-Z0-9]{2})[ -]?(\d{1,4}[A-Z]?)$/);
  if (!match)
    return result([], 'Use the airline code and scheduled flight number.');
  const [year, month, date] = day.split('-'),
    [_, code, no] = match;
  const url = address(
    'https://www.flightstats.com/v2/flight-tracker/' + code + '/' + no,
    { year, month: Number(month), date: Number(date) },
  );
  const f = flightState(await body(url))?.flight;
  const s = f?.schedule,
    h = f?.resultHeader,
    a = f?.departureAirport,
    b = f?.arrivalAirport;
  if (
    !s ||
    s.scheduledDeparture?.slice(0, 10) !== day ||
    String(h?.flightNumber).toUpperCase() !== no ||
    ![h.carrier?.fs, h.carrier?.iata, f.ticketHeader?.carrier?.fs].includes(
      code,
    )
  )
    return {
      ...result(
        [],
        'The flight tracker has no matching report for this flight and local departure date.',
      ),
      resources: [{ name: 'Open FlightStats', url }],
    };
  const table = await airports().catch(() => ({}) as Record<string, Row>);
  const pins = [a, b].flatMap((p) => {
    const apt = table[p?.iata];
    return apt
      ? [{ lat: apt.lat, lon: apt.lon, label: p.iata + ' · ' + p.name }]
      : [];
  });
  return {
    ...result(
      [
        record(
          'Cirium · FlightStats',
          code + ' ' + no + ' · ' + h.carrier?.name,
          url,
          {
            Status: f.status?.status,
            'Delay report': f.status?.statusDescription,
            From: a?.name,
            To: b?.name,
            'Scheduled departure (local)': s.scheduledDeparture,
            [(s.estimatedActualDepartureTitle || 'Reported') +
            ' departure (local)']: s.estimatedActualDeparture,
            'Departure terminal': a?.terminal,
            'Departure gate': a?.gate,
            'Scheduled arrival (local)': s.scheduledArrival,
            [(s.estimatedActualArrivalTitle || 'Reported') +
            ' arrival (local)']: s.estimatedActualArrival,
            'Arrival terminal': b?.terminal,
            'Arrival gate': b?.gate,
            'Baggage claim': b?.baggage,
            'Origin time zone': a?.timeZoneRegionName,
            'Destination time zone': b?.timeZoneRegionName,
          },
          {
            date: day,
            dateLabel: 'Departure date',
            carrier: carrier(code, h.carrier?.name),
          },
        ),
      ],
      'Times are local to each airport. Gate assignments and estimates may change.',
    ),
    map:
      pins.length === 2
        ? { title: 'Departure and arrival airports', pins, route: true }
        : undefined,
  };
};

export const airportBoard: Lookup = async ({ airport, direction, day }) => {
  const [year, month, date] = day.split('-'),
    url = address(
      'https://www.flightstats.com/v2/flight-tracker/' +
        direction +
        '/' +
        airport,
      { year, month: Number(month), date: Number(date) },
    );
  const html = await body(url),
    route = flightState(html)?.route,
    inbound = direction === 'arrivals';
  const port = route?.header?.[inbound ? 'arrivalAirport' : 'departureAirport'];
  if (!port || (port.iata || port.fs) !== airport)
    return {
      ...result([], 'No published airport board matched this airport.'),
      resources: [{ name: 'Open airport board', url }],
    };
  const tz = port.timeZoneRegionName,
    table = await airports();
  const local = new Intl.DateTimeFormat('sv-SE', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const flights = rows(route.flights || []).filter(
    (f) =>
      !f.isCodeshare &&
      f.carrier?.flightNumber &&
      Number.isFinite(Date.parse(f.sortTime)) &&
      local.format(new Date(f.sortTime)) === day,
  );
  const items = flights.map((f) => {
    const c = f.carrier,
      peer = f.airport,
      path = String(f.url || ''),
      source = path.startsWith('/flight-tracker/')
        ? 'https://www.flightstats.com/v2' + path
        : url;
    return record(
      'Cirium · FlightStats',
      c.fs + ' ' + c.flightNumber + ' · ' + c.name,
      source,
      {
        From: inbound ? peer?.fs : airport,
        To: inbound ? airport : peer?.fs,
        'Scheduled departure (local)': f.departureTime?.time24,
        'Scheduled arrival (local)': f.arrivalTime?.time24,
        Operator: f.operatedBy || c.name,
        'Board time zone': tz,
      },
      {
        id: f.sortTime + '/' + c.fs + f.carrier.flightNumber,
        date: day,
        dateLabel: 'Board date',
        carrier: carrier(c.fs, c.name),
        links: [{ name: 'Publisher airport board', url }],
      },
    );
  });
  const stops = [
    ...new Set([airport, ...flights.map((f) => f.airport?.fs).filter(Boolean)]),
  ];
  const pins = stops.flatMap((code) => {
    const a = table[code];
    return a
      ? [{ lat: a.lat, lon: a.lon, label: a.iata + ' · ' + a.name }]
      : [];
  });
  return {
    ...result(
      items,
      'Scheduled passenger services for ' +
        day +
        ' at ' +
        port.name +
        '. Airline codeshares are grouped under the operating listing. Open an individual flight for updated status.',
      Math.max(45, items.length),
    ),
    map: pins.length
      ? { title: inbound ? 'Origin airports' : 'Destination airports', pins }
      : undefined,
    resources: [{ name: 'Full publisher board', url }],
  };
};
