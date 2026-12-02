import { locate } from '../places';
import {
  address,
  chart,
  json,
  num,
  plain,
  record,
  result,
  rows,
  type Row,
} from '../source';
import type { Lookup, MapPin, RecordItem, Results } from '../types';
export const trafficLink = (lat: number, lon: number) =>
  address('https://www.google.com/maps/@', {
    api: 1,
    map_action: 'map',
    center: lat + ',' + lon,
    zoom: 13,
    basemap: 'roadmap',
    layer: 'traffic',
  });
const mapPin = (
  lat: unknown,
  lon: unknown,
  label: string,
  detail?: string,
): MapPin[] => {
  const y = num(lat),
    x = num(lon);
  return y !== null && x !== null && Math.abs(y) <= 90 && Math.abs(x) <= 180
    ? [{ lat: y, lon: x, label, detail: plain(detail) }]
    : [];
};
const classes: Record<string, { term: string; tags: string[] }> = {
  stations: {
    term: 'station',
    tags: ['station', 'halt', 'bus_station', 'tram_stop'],
  },
  airports: { term: 'airport', tags: ['aerodrome', 'terminal'] },
  hotels: { term: 'hotel', tags: ['hotel', 'hostel', 'guest_house'] },
  museums: { term: 'museum', tags: ['museum'] },
  sights: {
    term: 'tourist attraction',
    tags: [
      'attraction',
      'museum',
      'viewpoint',
      'castle',
      'monument',
      'memorial',
    ],
  },
};
export const placeMap: Lookup = async ({ place, category }) => {
  const geo = await locate(place);
  if (!geo)
    return result(
      [],
      'No destination matched. Try its local spelling or another nearby city.',
    );
  const { lat, lon } = geo,
    osm = 'https://www.openstreetmap.org',
    base = address(osm + '/', { mlat: lat, mlon: lon });
  const dirs = (label: string, y: number, x: number) => ({
    name: 'Directions to ' + label,
    url: address('https://www.google.com/maps/dir/', {
      api: 1,
      destination: y + ',' + x,
    }),
  });
  const center = record(
    'Open-Meteo · GeoNames',
    geo.name,
    'https://open-meteo.com/en/docs/geocoding-api',
    { Latitude: lat, Longitude: lon },
    { verifiable: false, links: [dirs(geo.name, lat, lon)] },
  );
  const items: RecordItem[] = [center],
    pins: MapPin[] = [{ lat, lon, label: geo.name }];
  let read = false;
  if (category === 'sights') {
    const url = address('https://en.wikipedia.org/w/api.php', {
      action: 'query',
      format: 'json',
      list: 'geosearch',
      gscoord: lat + '|' + lon,
      gsradius: 10000,
      gslimit: 25,
    });
    try {
      const d = await json(url);
      for (const p of rows(d.query?.geosearch)) {
        const pp = mapPin(p.lat, p.lon, p.title);
        if (!pp.length) continue;
        const link = 'https://en.wikipedia.org/?curid=' + Number(p.pageid);
        pins.push(...pp);
        items.push(
          record(
            'Wikipedia · geotagged places',
            p.title,
            link,
            {
              'Distance from city centre': Math.round(p.dist) + ' m',
              Latitude: p.lat,
              Longitude: p.lon,
            },
            { links: [dirs(p.title, p.lat, p.lon)] },
          ),
        );
      }
      read = true;
    } catch {}
  }
  if (category !== 'sights' || pins.length === 1) {
    const c = classes[category] || classes.sights;
    const url = address('https://photon.komoot.io/api/', {
      q: c.term + ' ' + place,
      lat,
      lon,
      limit: 35,
    });
    try {
      const d = await json(url);
      for (const f of rows(d.features)) {
        const p = f.properties,
          [x, y] = f.geometry?.coordinates || [];
        if (
          !p?.name ||
          !c.tags.includes(p.osm_value) ||
          Math.abs(y - lat) > 0.6 ||
          Math.abs(x - lon) * Math.cos((lat * Math.PI) / 180) > 0.6
        )
          continue;
        const type = (
            { N: 'node', W: 'way', R: 'relation' } as Record<string, string>
          )[p.osm_type],
          pp = mapPin(y, x, p.name, p.street);
        if (!type || !pp.length || !p.osm_id) continue;
        pins.push(...pp);
        items.push(
          record(
            'OpenStreetMap contributors · Photon',
            p.name,
            osm + '/' + type + '/' + p.osm_id,
            {
              Type: p.osm_value.replaceAll('_', ' '),
              Address: [p.housenumber, p.street, p.city, p.country]
                .filter(Boolean)
                .join(' '),
              Latitude: y,
              Longitude: x,
            },
            { links: [dirs(p.name, y, x)] },
          ),
        );
      }
      read = true;
    } catch {}
  }
  const trafficUrl = trafficLink(lat, lon);
  return {
    ...result(
      items,
      !read
        ? 'The destination was located, but the nearby places feed could not be refreshed.'
        : pins.length === 1
          ? 'No nearby places matched this category. The city centre is shown.'
          : 'Open a map pin for its name and location.',
    ),
    map: { title: geo.name, pins, trafficUrl },
    resources: [
      { name: 'Traffic map', url: trafficUrl },
      dirs(geo.name, lat, lon),
      { name: 'OpenStreetMap', url: base },
    ],
  };
};

async function roadIncidents(nsw: boolean): Promise<Results> {
  const url = nsw
    ? 'https://www.livetraffic.com/traffic/hazards/incident.json'
    : 'https://api.tfl.gov.uk/Road/all/Disruption';
  const d = await json(url),
    now = Date.now(),
    items: RecordItem[] = [],
    pins: MapPin[] = [];
  if (nsw) {
    const features = rows(d.features)
      .filter(
        (f) =>
          f.properties &&
          !f.properties.ended &&
          !(f.properties.end > 0 && f.properties.end < now),
      )
      .sort((a, b) => b.properties.lastUpdated - a.properties.lastUpdated)
      .slice(0, 40);
    for (const f of features) {
      const p = f.properties,
        road = p.roads?.[0] || {},
        title = plain(
          p.headline ||
            [road.mainStreet, road.suburb].filter(Boolean).join(' · ') ||
            p.mainCategory,
        );
      const date = num(p.lastUpdated);
      items.push(
        record(
          'Transport for NSW · Live Traffic',
          title,
          url,
          {
            'Incident type': p.mainCategory,
            Location: road.suburb,
            'Cross street': road.crossStreet,
            'Traffic advice': [p.adviceA, p.adviceB]
              .filter(Boolean)
              .join(' · '),
            'Expected delay': p.expectedDelay || undefined,
            'Traffic direction': road.quadrant,
          },
          {
            id: String(f.id),
            date: date && date > 0 ? new Date(date).toISOString() : undefined,
            dateLabel: 'Agency update',
            links: [
              {
                name: 'Live Traffic NSW',
                url:
                  'https://www.livetraffic.com/incident-details/' +
                  encodeURIComponent(f.id),
              },
            ],
          },
        ),
      );
      if (f.geometry?.type === 'Point')
        pins.push(
          ...mapPin(
            f.geometry.coordinates[1],
            f.geometry.coordinates[0],
            title,
            p.mainCategory,
          ),
        );
    }
  } else {
    const active = rows(d)
      .filter((p) => !p.endDateTime || Date.parse(p.endDateTime) > now)
      .sort(
        (a, b) =>
          Date.parse(b.currentUpdateDateTime) -
          Date.parse(a.currentUpdateDateTime),
      )
      .slice(0, 40);
    for (const p of active) {
      const title = plain(p.location || p.comments),
        date = p.currentUpdateDateTime || p.lastModifiedTime;
      items.push(
        record(
          'Transport for London',
          title,
          url,
          {
            Status: p.status,
            Severity: p.severity,
            'Incident type': p.category,
            Update: p.currentUpdate || p.comments,
            Start: p.startDateTime,
            'Expected end': p.endDateTime,
          },
          {
            id: p.id,
            date,
            dateLabel: 'Agency update',
            links: [
              {
                name: 'TfL traffic status',
                url: 'https://tfl.gov.uk/traffic/status/',
              },
            ],
          },
        ),
      );
      try {
        const [x, y] = JSON.parse(p.point);
        pins.push(...mapPin(y, x, title, p.severity));
      } catch {}
    }
  }
  return {
    ...result(
      items,
      'Road agency reports, ordered by last update. Long-running works can retain an older reporting time.',
    ),
    map: pins.length
      ? {
          title: nsw ? 'New South Wales incidents' : 'London road incidents',
          pins,
        }
      : undefined,
  };
}
async function nycSpeeds(): Promise<Results> {
  const base = 'https://data.cityofnewyork.us/resource/i4gi-tjb9.json',
    source = 'New York City DOT';
  const url = address(base, {
    $order: 'data_as_of DESC',
    $where: "status = '0' AND speed > '0'",
    $limit: 180,
  });
  const records = rows(await json(url)),
    seen = new Set<string>(),
    pins: MapPin[] = [];
  const readings = records
    .filter(
      (r) =>
        (num(r.speed) ?? 0) > 0 &&
        /^[0-9]+$/.test(r.link_id) &&
        r.link_name &&
        !seen.has(r.link_id) &&
        Boolean(seen.add(r.link_id)),
    )
    .slice(0, 40);
  const items = readings.map((p) => {
    const [lat, lon] = String(p.link_points || '')
      .trim()
      .split(/\s+/)[0]
      .split(',');
    pins.push(...mapPin(lat, lon, p.link_name, p.speed + ' mph'));
    return record(
      source,
      p.link_name,
      url,
      {
        'Reported speed (mph)': p.speed,
        Borough: p.borough,
        'Travel time (seconds)': p.travel_time,
        'Road link': p.link_id,
      },
      {
        id: p.link_id,
        date: p.data_as_of,
        dateLabel: 'Sensor report (New York local)',
      },
    );
  });
  const first = readings[0];
  const history = first
    ? address(base, {
        $where: "link_id='" + first.link_id + "' AND status='0'",
        $limit: 36,
        $order: 'data_as_of DESC',
      })
    : '';
  const samples = history
    ? await json(history)
        .then(rows)
        .catch(() => [])
    : [];
  return {
    ...result(
      items,
      'Road sensors report on their own schedule. The chart follows the first listed road segment. Check the observation time for the age of a reading.',
    ),
    map: pins.length
      ? { title: 'New York City traffic speeds', pins }
      : undefined,
    series:
      first && samples.length
        ? chart(
            first.link_name + ' · reported speed',
            'mph',
            source,
            history,
            samples.map((r) => ({ time: r.data_as_of, value: num(r.speed) })),
          )
        : undefined,
  };
}
export const roadTraffic: Lookup = async ({ area }) =>
  area === 'nyc' ? nycSpeeds() : roadIncidents(area === 'nsw');
