import { address, doc, num, plain, record, result, type Row } from '../source';
import type { Lookup, MapPin, RecordItem } from '../types';
const slug = (s: string) =>
  s
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const aliases: Record<string, string> = {
  delhi: 'new-delhi',
  bengaluru: 'bangalore',
  gurugram: 'gurgaon',
};
const webDay = (day: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(new Date(day + 'T12:00Z'))
    .replaceAll(' ', '-');
function canonical(d: Document, url: string) {
  try {
    return (
      new URL(
        d.querySelector('link[rel="canonical"]')?.getAttribute('href') || url,
      ).pathname.replace(/\/$/, '') === new URL(url).pathname.replace(/\/$/, '')
    );
  } catch {
    return false;
  }
}
export const indiaBuses: Lookup = async (v) => {
  const from = slug(v.from).replace(/^new-delhi$/, 'delhi'),
    to = slug(v.to).replace(/^new-delhi$/, 'delhi');
  const url = 'https://www.redbus.in/bus-tickets/' + from + '-to-' + to,
    booking = address(url, { onward: webDay(v.depart), doj: webDay(v.depart) }),
    resources = [{ name: 'Search redBus for ' + v.depart, url: booking }];
  let d: Document;
  try {
    d = await doc(url);
  } catch {
    return {
      ...result(
        [],
        'The operator directory could not be read for these cities.',
      ),
      resources,
    };
  }
  if (!canonical(d, url))
    return {
      ...result(
        [],
        'This route did not match the booking provider’s directory.',
      ),
      resources,
    };
  const table = Array.from(d.querySelectorAll('table')).find((t) =>
    /Bus Operator\s*First Bus\s*Last Bus/i.test(t.rows[0]?.textContent || ''),
  );
  const heading = Array.from(d.querySelectorAll('h2,h3')).find((h) =>
      /Bus Ticket Price$/i.test(h.textContent?.trim() || ''),
    ),
    range = plain(heading?.nextElementSibling?.textContent, 220);
  const items: RecordItem[] = Array.from(table?.rows || [])
    .slice(1)
    .flatMap((r) => {
      const c = Array.from(r.cells).map((t) => plain(t.textContent));
      if (!c[0] || c.length < 4) return [];
      return [
        record(
          'redBus · published operator directory',
          c[0],
          url,
          {
            Route: v.from + ' → ' + v.to,
            'First listed bus': c[1].replace(/^First Bus\s*-\s*/i, ''),
            'Last listed bus': c[2].replace(/^Last Bus\s*-\s*/i, ''),
            'Typical journey time': c[3].replace(/^Duration\s*-\s*/i, ''),
          },
          { links: resources },
        ),
      ];
    });
  if (range && /INR|₹/.test(range))
    items.unshift(
      record(
        'redBus · route guide',
        v.from + ' → ' + v.to,
        url,
        { 'Published route price range': range },
        { links: resources },
      ),
    );
  return {
    ...result(
      items,
      'Typical route prices and operating hours cover this route generally. Check the dated redBus search for ticket prices and remaining seats.',
    ),
    resources,
  };
};
export const flixBus: Lookup = async (v) => {
  const url =
      'https://global.flixbus.com/bus-routes/bus-' +
      slug(v.from) +
      '-' +
      slug(v.to),
    resources = [
      { name: 'Check seats with FlixBus', url: 'https://global.flixbus.com/' },
    ];
  let d: Document;
  try {
    d = await doc(url);
  } catch {
    return {
      ...result([], 'FlixBus returned no route guide for these cities.'),
      resources,
    };
  }
  if (!canonical(d, url))
    return { ...result([], 'No matching route guide.'), resources };
  const docs = Array.from(
    d.querySelectorAll('script[type="application/ld+json"]'),
  ).flatMap((s) => {
    try {
      const data = JSON.parse(s.textContent || 'null');
      return data?.['@graph'] || (Array.isArray(data) ? data : [data]);
    } catch {
      return [];
    }
  });
  const trip = docs.find((p) => p?.['@type'] === 'BusTrip'),
    offer = docs.find((p) => p?.['@type'] === 'Product')?.offers;
  if (!trip)
    return {
      ...result([], 'The operator did not return a matching coach route.'),
      resources,
    };
  const pins: MapPin[] = [];
  const items = [
    record('FlixBus', trip.name, url, {
      'Published route fare from':
        (num(offer?.lowPrice) ?? 0) > 0 &&
        /^[A-Z]{3}$/.test(offer?.priceCurrency)
          ? offer.priceCurrency + ' ' + offer.lowPrice
          : undefined,
      Operator: trip.provider?.name,
    }),
  ];
  for (const [label, stops] of [
    ['Departure stop', trip.departureBusStop],
    ['Arrival stop', trip.arrivalBusStop],
  ] as [string, Row[]][]) {
    for (const stop of Array.isArray(stops) ? stops : []) {
      const lat = num(stop.geo?.latitude),
        lon = num(stop.geo?.longitude);
      if (lat !== null && lon !== null)
        pins.push({ lat, lon, label: stop.name });
      items.push(
        record(
          'FlixBus',
          stop.name,
          url,
          {
            Type: label,
            Street: stop.address?.streetAddress,
            City: stop.address?.addressLocality,
            Country: stop.address?.addressCountry,
          },
          { id: label + stop.name },
        ),
      );
    }
  }
  return {
    ...result(
      items,
      'FlixBus publishes route-level starting fares and stop locations. Pick a departure on its booking site for the price and seats on your date.',
    ),
    map: pins.length
      ? { title: 'FlixBus boarding and arrival stops', pins }
      : undefined,
    resources: [{ name: 'Check dates with FlixBus', url }],
  };
};
export const indiaRail: Lookup = async (v) => {
  const from = aliases[slug(v.from)] || slug(v.from),
    to = aliases[slug(v.to)] || slug(v.to);
  const url =
      'https://www.ixigo.com/by-train-rail/' + from + '-to-' + to + '-by-train',
    resources = [
      {
        name: 'Check tickets and class availability at IRCTC',
        url: 'https://www.irctc.co.in/nget/train-search',
      },
    ];
  let d: Document;
  try {
    d = await doc(url);
  } catch {
    return {
      ...result(
        [],
        'No timetable returned for these cities. Check the official reservation search.',
      ),
      resources,
    };
  }
  if (!canonical(d, url))
    return { ...result([], 'No matching timetable returned.'), resources };
  const week = new Date(v.depart + 'T12:00Z')
    .toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })
    .toLowerCase();
  const trains = Array.from(d.querySelectorAll('table'))
    .filter((t) => /Day of Departure/i.test(t.rows[0]?.textContent || ''))
    .flatMap((t) => Array.from(t.rows).slice(1))
    .flatMap((r) => {
      const [name, days, dep, arr, origin, destination, duration] = Array.from(
        r.cells,
      ).map((c) => plain(c.textContent));
      const no = name?.match(/\b(\d{5})\b/)?.[1];
      if (!no || (!/^daily$/i.test(days) && !days.toLowerCase().includes(week)))
        return [];
      return [
        record(
          'ixigo · published train timetable',
          name,
          url,
          {
            Origin: origin,
            Destination: destination,
            'Scheduled departure (IST)': dep,
            'Scheduled arrival (IST)': arr,
            'Days of operation': days,
            'Journey time': duration,
          },
          {
            id: no,
            date: v.depart,
            dateLabel: 'Scheduled date',
            links: [
              {
                name: 'Train running status',
                url: 'https://www.railyatri.in/live-train-status/' + no,
              },
              ...resources,
            ],
          },
        ),
      ];
    });
  return {
    ...result(
      trains,
      'Trains are matched to the published day of operation. IRCTC confirms date-specific cancellations, fares, class and availability.',
    ),
    resources,
  };
};
