import { indiaBuses, flixBus, indiaRail } from './routes';
import {
  address,
  json,
  longCache,
  num,
  record,
  result,
  rows,
  type Row,
} from '../source';
import type { Lookup, MapPin, Values } from '../types';

const regio = 'https://brn-ybus-pubapi.sa.cz/restapi';
const regioHeaders = { 'X-Currency': 'EUR', 'X-Lang': 'en' };
const norm = (v: string) =>
  v
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
function stationPin(p: Row | undefined): MapPin[] {
  const lat = num(p?.latitude),
    lon = num(p?.longitude);
  return lat !== null && lon !== null
    ? [{ lat, lon, label: p?.fullname || p?.name || p?.stationName }]
    : [];
}
const travelLinks = (v: Values) => [
  {
    name: 'Worldwide route options',
    url:
      'https://www.rome2rio.com/map/' +
      encodeURIComponent(v.from) +
      '/' +
      encodeURIComponent(v.to),
  },
  {
    name: 'Bus and rail directions',
    url: address('https://www.google.com/maps/dir/', {
      api: 1,
      origin: v.from,
      destination: v.to,
      travelmode: 'transit',
    }),
  },
  {
    name: 'Indian Railways · reservations',
    url: 'https://www.irctc.co.in/nget/train-search',
  },
  { name: 'redBus · coach tickets', url: 'https://www.redbus.in/' },
];
export const groundTickets: Lookup = async (v) => {
  if (v.network === 'india') return indiaBuses(v);
  if (v.network === 'flix') return flixBus(v);
  const directory = await longCache('regiojet-locations', () =>
      json(regio + '/consts/locations', { headers: regioHeaders }),
    ),
    cities = rows(directory.value).flatMap((country) => rows(country.cities));
  const find = (s: string) =>
    cities.find((c) =>
      [c.name, ...(c.aliases || [])].some(
        (n) => typeof n === 'string' && norm(n) === norm(s),
      ),
    );
  const a = find(v.from),
    b = find(v.to),
    resources = travelLinks(v);
  if (!a || !b)
    return {
      ...result(
        [],
        'RegioJet does not list one of these cities. Use worldwide directions or a regional ticket office below. Try Prague to Brno for train and coach inventory.',
      ),
      resources,
    };
  const url = address(regio + '/routes/search/simple', {
      departureDate: v.depart,
      tariffs: 'REGULAR',
      fromLocationType: 'CITY',
      fromLocationId: a.id,
      toLocationType: 'CITY',
      toLocationId: b.id,
    }),
    data = await json(url, { headers: regioHeaders });
  const checkout = address('https://regiojet.com/', {
    departureCity: a.id,
    arrivalCity: b.id,
    departureDate: v.depart,
  });
  const stations = rows(a.stations).concat(rows(b.stations));
  const choices = rows(data.routes)
    .filter(
      (p) =>
        p.bookable === true &&
        (num(p.freeSeatsCount) ?? 0) > 0 &&
        (num(p.priceFrom) ?? 0) > 0 &&
        p.departureTime?.slice(0, 10) === v.depart &&
        (v.vehicle === 'all' ||
          p.vehicleTypes?.includes(v.vehicle === 'rail' ? 'TRAIN' : 'BUS')),
    )
    .sort(
      (x, y) =>
        x.priceFrom - y.priceFrom ||
        x.departureTime.localeCompare(y.departureTime),
    );
  const items = choices.map((p) => {
    const from = stations.find((s) => s.id === p.departureStationId),
      to = stations.find((s) => s.id === p.arrivalStationId);
    const transport = (p.vehicleTypes as string[])
      .map((t) => (t === 'BUS' ? 'Coach' : t === 'TRAIN' ? 'Train' : t))
      .join(' + ');
    return record(
      'RegioJet',
      transport +
        ' · ' +
        p.departureTime.slice(11, 16) +
        ' → ' +
        p.arrivalTime.slice(11, 16),
      url,
      {
        From: from?.fullname || a.name,
        To: to?.fullname || b.name,
        'Adult fare from': 'EUR ' + Number(p.priceFrom).toFixed(2),
        'Available seats': p.freeSeatsCount,
        Transfers: p.transfersCount,
        Duration: p.travelTime,
        'Scheduled departure': p.departureTime,
        'Scheduled arrival': p.arrivalTime,
        'Predicted departure': p.predictedDepartureTime,
        'Predicted arrival': p.predictedArrivalTime,
        'Service class': p.vehicleStandards?.join(', '),
      },
      {
        id: String(p.id),
        date: v.depart,
        dateLabel: 'Departure date',
        fare: {
          amount: Number(p.priceFrom),
          currency: 'EUR',
          seller: 'RegioJet',
          kind: 'quote',
          route: a.name + ' → ' + b.name,
          departure: v.depart,
        },
        links: [{ name: 'Check ticket with RegioJet', url: checkout }],
      },
    );
  });
  const used = new Set(
    choices.flatMap((p) => [p.departureStationId, p.arrivalStationId]),
  );
  const pins = stations.filter((s) => used.has(s.id)).flatMap(stationPin);
  return {
    ...result(
      items,
      'Bookable one-way journeys for one adult, in EUR. RegioJet sets availability and the final fare.',
    ),
    map: pins.length
      ? { title: 'Departure and arrival stations', pins }
      : undefined,
    resources: [{ name: 'Check RegioJet', url: checkout }, ...resources],
  };
};
const finnish = 'https://rata.digitraffic.fi/api/v1';
const fiHeaders = {
  'Digitraffic-User': 'EverestQ/Qknows Travel',
  'Accept-Encoding': 'gzip',
};
const localFi = (v: string) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Helsinki',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(v));
async function finland(v: Values) {
  const directory = await longCache('finnish-passenger-stations', () =>
    json(finnish + '/metadata/stations', { headers: fiHeaders }),
  );
  const stations = rows(directory.value).filter((s) => s.passengerTraffic);
  const find = (name: string) =>
    stations.find((s) =>
      [
        s.stationName,
        s.stationShortCode,
        s.stationName.replace(/ asema$/i, ''),
      ].some((n) => norm(n) === norm(name)),
    );
  const a = find(v.from),
    b = find(v.to);
  if (!a || !b)
    return result(
      [],
      'Enter a Finnish passenger station or its code. Helsinki (HKI) and Tampere (TPE) are supported.',
    );
  const url = address(
    finnish +
      '/live-trains/station/' +
      a.stationShortCode +
      '/' +
      b.stationShortCode,
    { departure_date: v.depart },
  );
  const data = rows(await json(url, { headers: fiHeaders }));
  const items = data
    .filter((t) => ['Long-distance', 'Commuter'].includes(t.trainCategory))
    .flatMap((t) => {
      const timeline = rows(t.timeTableRows),
        idx = timeline.findIndex(
          (s) =>
            s.stationShortCode === a.stationShortCode &&
            s.type === 'DEPARTURE' &&
            s.commercialStop,
        );
      const from = timeline[idx],
        to = timeline
          .slice(idx + 1)
          .find(
            (s) =>
              s.stationShortCode === b.stationShortCode &&
              s.type === 'ARRIVAL' &&
              s.commercialStop,
          );
      if (!from || !to || localFi(from.scheduledTime).slice(0, 10) !== v.depart)
        return [];
      return [
        record(
          'Fintraffic · Digitraffic',
          (t.commuterLineID || t.trainType) + ' ' + t.trainNumber,
          url,
          {
            Status:
              t.cancelled || from.cancelled || to.cancelled
                ? 'Cancelled'
                : t.runningCurrently
                  ? 'Running'
                  : 'Timetabled',
            From: a.stationName,
            To: b.stationName,
            Operator: t.operatorShortCode,
            'Scheduled departure (Helsinki)': localFi(from.scheduledTime),
            'Scheduled arrival (Helsinki)': localFi(to.scheduledTime),
            'Departure track': from.commercialTrack,
            'Arrival track': to.commercialTrack,
            'Actual departure': from.actualTime && localFi(from.actualTime),
            'Estimated arrival':
              to.liveEstimateTime && localFi(to.liveEstimateTime),
            'Actual arrival': to.actualTime && localFi(to.actualTime),
            'Reported arrival delay (minutes)': to.differenceInMinutes,
          },
          {
            id: t.departureDate + '/' + t.trainNumber,
            date: v.depart,
            dateLabel: 'Departure date',
            links: [
              {
                name: 'Check train with VR',
                url: 'https://www.vr.fi/en/railway-traffic',
              },
            ],
          },
        ),
      ];
    });
  return {
    ...result(
      items,
      'Finland passenger services. Reported, estimated and scheduled times are identified separately.',
    ),
    map: {
      title: 'Passenger stations',
      pins: [...stationPin(a), ...stationPin(b)],
      route: true,
    },
  };
}
export const railJourneys: Lookup = async (v) => {
  if (v.network === 'india') return indiaRail(v);
  if (v.network === 'fi') return finland(v);
  const url = address('https://transport.opendata.ch/v1/connections', {
      from: v.from,
      to: v.to,
      date: v.depart,
      time: '09:00',
      limit: 8,
    }),
    data = await json(url);
  const journeys = rows(data.connections || []).filter(
    (j) => j.from?.departure?.slice(0, 10) === v.depart,
  );
  const items = journeys.map((j) => {
    const from = j.from,
      to = j.to;
    return record(
      'Swiss public transport',
      from.station.name +
        ' → ' +
        to.station.name +
        ' · ' +
        from.departure.slice(11, 16),
      url,
      {
        'Scheduled departure': from.departure,
        'Scheduled arrival': to.arrival,
        Platform: from.platform,
        'Expected departure': from.prognosis?.departure,
        'Expected arrival': to.prognosis?.arrival,
        'Departure delay (minutes)': from.delay,
        Transfers: j.transfers,
        Services: j.products?.join(' → '),
        'Change at': (j.sections || [])
          .slice(0, -1)
          .map((s: Row) => s.arrival?.station?.name)
          .filter(Boolean)
          .join(' → '),
        Operators: [
          ...new Set(
            (j.sections || [])
              .map((s: Row) => s.journey?.operator)
              .filter(Boolean),
          ),
        ].join(', '),
      },
      {
        id: from.departure + '/' + j.products?.join('/'),
        date: v.depart,
        dateLabel: 'Departure date',
        links: [
          {
            name: 'Check SBB timetable',
            url: address('https://www.sbb.ch/en', {
              von: v.from,
              nach: v.to,
              datum: v.depart,
            }),
          },
        ],
      },
    );
  });
  const first = journeys[0],
    stops = first
      ? [first.from, ...(first.sections || []).map((s: Row) => s.arrival)]
      : [];
  const pins = stops.flatMap((s) => {
    const p = s?.station;
    return p && num(p.coordinate?.x) !== null && num(p.coordinate?.y) !== null
      ? [{ lat: p.coordinate.x, lon: p.coordinate.y, label: p.name }]
      : [];
  });
  return {
    ...result(
      items,
      'Swiss timetable connections from 09:00 local time on the selected date. Live predictions appear when the operator supplies them.',
    ),
    map: pins.length
      ? { title: 'Stations on the first connection', pins, route: true }
      : undefined,
  };
};
