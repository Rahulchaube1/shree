import {
  address,
  doc,
  json,
  longCache,
  record,
  result,
  type Row,
} from '../source';
import { feedCache } from '../../discover/cache';
import { airports } from './flights';
import { indexedFares } from './flight-sources';
import type {
  Destination,
  ExploreFeed,
  ExplorePlace,
  ExplorePrice,
  ExploreRoute,
} from './explore-types';

function place(
  p: Row,
  regions: Map<string, string>,
  name?: string,
  country?: string,
): ExplorePlace {
  return {
    code: p.iata,
    name: name || p.city || p.name,
    airport: p.name,
    country: country || p.country,
    region: regions.get(p.country) || '',
    lat: Number(p.lat),
    lon: Number(p.lon),
  };
}
export function network(d: Document, code: string, url: string) {
  const canonical = d
    .querySelector('link[rel="canonical"]')
    ?.getAttribute('href');
  if (
    !canonical ||
    new URL(canonical, url).pathname.replace(/\/$/, '') !==
      '/' + code + '/destinations'
  )
    return [];
  return Array.from(d.querySelectorAll('li.map-left-item')).flatMap((li) => {
    const to = li.querySelector('.map-left-item__iata')?.textContent?.trim();
    if (!to || !/^[A-Z]{3}$/.test(to) || to === code) return [];
    const minutes = Number(li.getAttribute('data-minutes')) || undefined;
    const route: ExploreRoute = {
      from: code,
      to,
      minutes,
      airlines: (li.getAttribute('data-airlines') || '')
        .split(',')
        .filter((v) => /^[A-Z0-9]{2}$/.test(v)),
      url,
    };
    const coords = (li.getAttribute('data-coordinates') || '')
      .split(',')
      .map(Number);
    return [
      {
        route,
        city: li.querySelector('.map-left-item__city')?.textContent?.trim(),
        country: li.getAttribute('data-country') || '',
        coords,
      },
    ];
  });
}
export function originDeals(
  d: Document,
  from: string,
  url: string,
  today: string,
): ExplorePrice[] {
  const seen = new Set<string>(),
    offers: ExplorePrice[] = [];
  const day = (s: string) =>
    s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
  for (const card of d.querySelectorAll('a[data-testid^="dealCard_"][href]')) {
    const href = new URL(card.getAttribute('href')!, url),
      path = href.pathname.match(
        /^\/transport\/flights\/([a-z]{3})\/([a-z]{3})\/(\d{8})(?:\/(\d{8}))?\/?$/i,
      );
    if (
      !path ||
      href.origin !== new URL(url).origin ||
      path[1].toUpperCase() !== from
    )
      continue;
    const to = path[2].toUpperCase(),
      depart = day(path[3]),
      back = path[4] ? day(path[4]) : '';
    const key = [to, depart, back].join('/');
    if (depart < today || seen.has(key)) continue;
    seen.add(key);
    for (const p of indexedFares(
      d,
      { from, to, depart, return: back },
      url,
      false,
    )) {
      const f = p.fare;
      if (!f) continue;
      offers.push({
        from,
        to,
        depart,
        back: back || undefined,
        amount: f.amount,
        unit: f.currency,
        source: p.source,
        url: p.links?.[0]?.url || p.url,
        airline:
          p.carrier?.name || p.facts.find((v) => v.label === 'Airline')?.value,
        airlineCode: p.carrier?.code,
        stops: p.flight?.outbound.stops,
        returnStops: p.flight?.inbound?.stops,
      });
    }
  }
  return [
    ...new Map(
      offers.map((f) => [
        [
          f.from,
          f.to,
          f.depart,
          f.back,
          f.airline,
          f.unit,
          f.amount,
          f.stops,
          f.returnStops,
        ].join('|'),
        f,
      ]),
    ).values(),
  ];
}
const cached = feedCache<Omit<ExploreFeed, 'checkedAt' | 'stale'>>(
  180000,
  1800000,
  60,
);
export async function explorer(code: string): Promise<ExploreFeed | null> {
  const table = await airports(),
    origin = table[code];
  if (!origin) return null;
  const result = await cached(code, async () => {
    const today = new Date().toISOString().slice(0, 10),
      half = new Date();
    half.setUTCMonth(half.getUTCMonth() + 6);
    const end = half.toISOString().slice(0, 10),
      sky =
        'https://www.skyscanner.co.in/flights-from/' + code.toLowerCase() + '/',
      schedule = 'https://www.flightsfrom.com/' + code + '/destinations';
    const ryan = address('https://www.ryanair.com/api/farfnd/v4/oneWayFares', {
      departureAirportIataCode: code,
      outboundDepartureDateFrom: today,
      outboundDepartureDateTo: end,
      market: 'en-gb',
      currency: 'GBP',
      limit: 150,
    });
    const euro =
      'AL AT BA BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IL IS IT JO LT LU LV MA ME MK MT NL NO PL PT RO RS SE SI SK TN TR'
        .split(' ')
        .includes(origin.country);
    const [routes, deals, low, fx, directory] = await Promise.allSettled([
      doc(schedule).then((d) => network(d, code, schedule)),
      doc(sky).then((d) => originDeals(d, code, sky, today)),
      euro
        ? json(ryan).then(
            (d) =>
              (d.fares || []).flatMap((x: Row) => {
                const f = x.outbound;
                if (
                  f?.departureAirport?.iataCode !== code ||
                  !f.arrivalAirport?.iataCode ||
                  !f.departureDate ||
                  f.departureDate.slice(0, 10) < today ||
                  f.departureDate.slice(0, 10) > end ||
                  !(f.price?.value > 0) ||
                  f.price.currencyCode !== 'GBP'
                )
                  return [];
                return [
                  {
                    from: code,
                    to: f.arrivalAirport.iataCode,
                    depart: f.departureDate.slice(0, 10),
                    amount: f.price.value,
                    unit: 'GBP',
                    source: 'Ryanair',
                    url:
                      'https://www.ryanair.com/gb/en/trip/flights/select?' +
                      new URLSearchParams({
                        adults: '1',
                        dateOut: f.departureDate.slice(0, 10),
                        originIata: code,
                        destinationIata: f.arrivalAirport.iataCode,
                        isReturn: 'false',
                      }),
                    airline: 'Ryanair',
                    airlineCode: String(f.flightNumber || '').slice(0, 2),
                    localTime: f.departureDate,
                  },
                ];
              }) as ExplorePrice[],
          )
        : Promise.resolve([] as ExplorePrice[]),
      longCache('explore-reference-currency', () =>
        json('https://api.frankfurter.dev/v1/latest?base=EUR'),
      ),
      longCache('travel-country-directory', () =>
        json(
          'https://raw.githubusercontent.com/mledoze/countries/master/countries.json',
        ),
      ),
    ]);
    if (
      routes.status === 'rejected' &&
      deals.status === 'rejected' &&
      (!euro || low.status === 'rejected')
    )
      throw Error('Destination sources unavailable');
    const countries: Row[] =
        directory.status === 'fulfilled' ? directory.value.value : [],
      regions = new Map(countries.map((v) => [v.cca2, v.region! as string]));
    const names = new Map(
        countries.map((v) => [v.cca2, v.name.common as string]),
      ),
      dest = new Map<string, Destination>();
    function add(
      to: string,
      fallback?: { city?: string; country: string; coords: number[] },
    ) {
      if (dest.has(to)) return dest.get(to);
      const apt = table[to];
      if (
        !apt &&
        !(
          fallback?.coords.length === 2 &&
          fallback.coords.every(Number.isFinite)
        )
      )
        return;
      const loc = apt
        ? place(
            apt,
            regions,
            fallback?.city,
            fallback?.country || names.get(apt.country),
          )
        : {
            code: to,
            name: fallback!.city || to,
            airport: to,
            country: fallback!.country,
            region: '',
            lat: fallback!.coords[0],
            lon: fallback!.coords[1],
          };
      const entry: Destination = { ...loc, routes: [], fares: [] };
      dest.set(to, entry);
      return entry;
    }
    if (routes.status === 'fulfilled')
      for (const entry of routes.value)
        add(entry.route.to, entry)?.routes.push(entry.route);
    for (const group of [deals, low])
      if (group.status === 'fulfilled')
        for (const fare of group.value)
          if (fare.depart <= end) add(fare.to)?.fares.push(fare);
    const f = fx.status === 'fulfilled' ? fx.value.value : undefined;
    return {
      origin: place(origin, regions, undefined, names.get(origin.country)),
      destinations: [...dest.values()],
      rates: f?.base === 'EUR' ? { ...f.rates, EUR: 1 } : {},
      rateDate: f?.date,
      sources: [
        {
          name: 'FlightsFrom · published routes',
          url: schedule,
          available: routes.status === 'fulfilled' && routes.value.length > 0,
        },
        {
          name: 'Skyscanner · dated fares',
          url: sky,
          available: deals.status === 'fulfilled' && deals.value.length > 0,
        },
        ...(euro
          ? [
              {
                name: 'Ryanair · fare finder',
                url: ryan,
                available: low.status === 'fulfilled' && low.value.length > 0,
              },
            ]
          : []),
      ],
    };
  });
  return {
    ...result.value,
    checkedAt: new Date(result.time).toISOString(),
    stale: result.stale,
  };
}

export async function exploreRecords(v: Record<string, string>) {
  const feed = await explorer(v.from || 'DEL');
  if (!feed) return result([], 'Choose an airport from the directory.');
  const items = feed.destinations.map((p) =>
    record(
      'Qknows Travel · source directory',
      p.name + ' · ' + p.code,
      p.routes[0]?.url || p.fares[0]?.url,
      {
        Airport: p.airport,
        Country: p.country,
        'Published departure': feed.origin.code,
        'Price records': p.fares.length,
      },
      { id: p.code, verifiable: false },
    ),
  );
  return {
    ...result(
      items,
      'Select a destination on the Explore map to compare travel dates, carriers and prices.',
      items.length,
    ),
    checkedAt: feed.checkedAt,
    stale: feed.stale,
  };
}
