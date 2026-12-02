import {
  address,
  body,
  doc,
  json,
  plain,
  record,
  result,
  rows,
  type Row,
} from '../source';
import type { Lookup, Results } from '../types';

const ntes = 'https://enquiry.indianrail.gov.in/mntes/';
const amtrak = 'https://www.amtrak.com/track-your-train';
const mtrStops: Record<string, string> = {
  HOK: 'Hong Kong',
  KOW: 'Kowloon',
  OLY: 'Olympic',
  NAC: 'Nam Cheong',
  LAK: 'Lai King',
  TSY: 'Tsing Yi',
  SUN: 'Sunny Bay',
  TUC: 'Tung Chung',
};
async function amtrakBoard(service: string): Promise<Results> {
  if (!/^\d{1,4}$/.test(service))
    return result([], 'Enter an Amtrak train number, for example 1 or 6.');
  const url = 'https://api-v3.amtraker.com/v3/trains/' + service,
    data = await json(url);
  const items = (Array.isArray(data) ? data : rows(data[service] || []))
    .filter((t: Row) => String(t.trainNum) === service)
    .flatMap((t: Row) =>
      rows(t.stations).map((s) =>
        record(
          'Amtraker · Amtrak',
          s.name + ' · ' + t.routeName,
          url,
          {
            Train: t.trainNum,
            Station: s.code,
            Progress: s.status,
            'Scheduled arrival': s.schArr,
            'Scheduled departure': s.schDep,
            'Reported arrival': s.arr,
            'Reported departure': s.dep,
            Platform: s.platform,
            'Station time zone': s.tz,
          },
          {
            id: t.trainID + '/' + s.code,
            date: t.lastValTS || t.updatedAt,
            dateLabel: 'Train report',
            links: [{ name: 'Amtrak train status', url: amtrak }],
          },
        ),
      ),
    );
  return {
    ...result(
      items,
      'Station progress for services the feed currently lists. Times for upcoming stops are estimates.',
    ),
    resources: [{ name: 'Amtrak train status', url: amtrak }],
  };
}
async function indianTrain(service: string): Promise<Results> {
  const resources = [
    { name: 'Indian Railways · live running status (NTES)', url: ntes },
    {
      name: 'IRCTC · seats and reservations',
      url: 'https://www.irctc.co.in/nget/train-search',
    },
  ];
  if (!/^\d{5}$/.test(service))
    return {
      ...result(
        [],
        'Enter a five-digit Indian Railways passenger train number.',
      ),
      resources,
    };
  const url = 'https://www.ixigo.com/trains/' + service,
    liveUrl = 'https://www.railyatri.in/live-train-status/' + service;
  const [tt, live] = await Promise.allSettled([
    doc(url),
    body(liveUrl).then((html) => {
      const text = html.match(
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
      )?.[1];
      return text ? JSON.parse(text).props?.pageProps?.ltsData : null;
    }),
  ]);
  if (tt.status === 'rejected' && live.status === 'rejected')
    throw Error('Rail sources unavailable');
  const latest = live.status === 'fulfilled' ? live.value : null;
  const reports =
    latest?.success &&
    String(latest.train_number) === service &&
    latest.title &&
    latest.train_start_date
      ? [
          record(
            'RailYatri · passenger train status',
            service + ' · ' + latest.train_name,
            liveUrl,
            {
              'Running report': latest.title,
              From: latest.source_stn_name,
              To: latest.dest_stn_name,
              'Scheduled departure (IST)': latest.std,
              'Last reported station': latest.current_station_name,
              'Next reported station': latest.next_station_name,
              'Reported platform': latest.platform_number || undefined,
              'Source update': latest.status_as_of || latest.updated_time,
            },
            {
              date: latest.train_start_date,
              dateLabel: 'Service start date',
              links: resources,
            },
          ),
        ]
      : [];
  const d = tt.status === 'fulfilled' ? tt.value : null;
  let train: Row | undefined;
  for (const script of Array.from(
    d?.querySelectorAll('script[type="application/ld+json"]') || [],
  )) {
    try {
      const t = JSON.parse(script.textContent || 'null');
      if (t?.['@type'] === 'TrainTrip' && String(t.trainNumber) === service)
        train = t;
    } catch {}
  }
  if (!train)
    return {
      ...result(reports, 'No published timetable matched that train number.'),
      resources,
    };
  const t = train,
    table = Array.from(d?.querySelectorAll('table') || []).find((el) =>
      /Stn Code/i.test(el.rows[0]?.textContent || ''),
    );
  const items = Array.from(table?.rows || []).flatMap((r) => {
    const cells = Array.from(r.querySelectorAll('td')).map((c) =>
      plain(c.textContent || ''),
    );
    if (cells.length < 9 || !/^[A-Z0-9]{1,6}$/.test(cells[0])) return [];
    return [
      record(
        'ixigo · Indian Railways timetable',
        cells[1] + ' (' + cells[0] + ')',
        url,
        {
          Train: service + ' · ' + t.trainName,
          'Scheduled arrival (IST)': cells[2],
          'Scheduled departure (IST)': cells[3],
          'Scheduled stop': cells[4],
          'Distance (km)': cells[5],
          'Listed platform': cells[6],
          'Journey day': cells[8],
        },
        { id: service + '/' + cells[0] + '/' + cells[8], links: resources },
      ),
    ];
  });
  return {
    ...result(
      [...reports, ...items],
      (reports.length
        ? 'RailYatri reports the service status for the start date shown. '
        : 'A running report is unavailable. ') +
        'Station times from ixigo are the published timetable in India Standard Time. Check NTES for official running status.',
    ),
    resources,
  };
}
async function londonBus(service: string): Promise<Results> {
  if (!/^[a-z0-9]{1,5}$/i.test(service))
    return result([], 'Enter a London bus route such as 24 or N15.');
  const url =
      'https://api.tfl.gov.uk/Line/' + service.toLowerCase() + '/Arrivals',
    data = rows(await json(url)),
    now = Date.now();
  const items = data
    .filter(
      (r) =>
        r.modeName === 'bus' &&
        r.lineId?.toLowerCase() === service.toLowerCase() &&
        Date.parse(r.expectedArrival) > now &&
        Date.parse(r.timestamp) > now - 10 * 60000,
    )
    .sort((a, b) => a.expectedArrival.localeCompare(b.expectedArrival))
    .map((r) =>
      record(
        'Transport for London',
        'Bus ' + r.lineName + ' · ' + r.stationName,
        url,
        {
          Destination: r.destinationName || r.towards,
          'Expected arrival': r.expectedArrival,
          Stop: r.naptanId,
          'Stop letter': r.platformName,
        },
        {
          id: r.id + '/' + r.naptanId,
          date: r.timestamp,
          dateLabel: 'Prediction issued',
          links: [
            {
              name: 'Open stop board',
              url:
                'https://tfl.gov.uk/bus/stop/' + encodeURIComponent(r.naptanId),
            },
          ],
        },
      ),
    );
  return result(
    items,
    'Upcoming predictions on this route across its stops. TfL reports times in UTC.',
  );
}
async function hongKong(service: string): Promise<Results> {
  const raw = service.toUpperCase(),
    station = Object.keys(mtrStops).find(
      (code) => code === raw || mtrStops[code].toUpperCase() === raw,
    );
  if (!station)
    return result(
      [],
      'Choose a Tung Chung line station: ' +
        Object.entries(mtrStops)
          .map(([k, v]) => v + ' (' + k + ')')
          .join(', ') +
        '.',
    );
  const url = address(
      'https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php',
      { line: 'TCL', sta: station, lang: 'EN' },
    ),
    d = await json(url),
    board = d.data?.['TCL-' + station];
  const stamp = (s: string) => s?.replace(' ', 'T') + '+08:00';
  const entries = ['UP', 'DOWN'].flatMap((dir) =>
    rows(board?.[dir] || [])
      .filter((s) => s.valid === 'Y' && Date.parse(stamp(s.time)) > Date.now())
      .map((s) =>
        record(
          'Hong Kong MTR',
          mtrStops[station] + ' → ' + (mtrStops[s.dest] || s.dest),
          url,
          {
            'Expected arrival (Hong Kong)': stamp(s.time),
            Platform: s.plat,
            Direction: dir,
            Line: 'Tung Chung',
          },
          {
            id: dir + '/' + s.time + '/' + s.plat,
            date: stamp(board.curr_time || d.curr_time),
            dateLabel: 'Station report',
            links: [
              {
                name: 'MTR journey planner',
                url: 'https://www.mtr.com.hk/en/customer/jp/index.php',
              },
            ],
          },
        ),
      ),
  );
  return result(
    entries,
    d.message && d.status === 0
      ? plain(d.message)
      : 'Tung Chung line arrivals in Hong Kong local time (UTC+8).',
  );
}
export const stationBoard: Lookup = async ({ network, service }) => {
  if (network === 'india') return indianTrain(service || '12952');
  if (network === 'london') return londonBus(service || '24');
  if (network === 'hk') return hongKong(service || 'HOK');
  return amtrakBoard(service || '1');
};
