import {
  address,
  iso,
  json,
  num,
  number,
  record,
  result,
  rows,
  words,
} from './source';
import type { Row } from './source';
import type { Lookup } from './types';
import { feedCache } from '../discover/cache';
const orbitalElements = feedCache<Row[]>(2 * 3600000, 24 * 3600000, 4);
async function satelliteGroup(group: string) {
  return orbitalElements(group, async () =>
    rows(
      await json(
        address('https://celestrak.org/NORAD/elements/gp.php', {
          GROUP: group,
          FORMAT: 'JSON',
        }),
      ),
    ),
  );
}
async function alternateSatellites(group: string, q: string) {
  const ids = group === 'stations' ? [25544, 48274] : [38771, 43689, 33591];
  const replies = await Promise.allSettled(
    ids.map((n) =>
      json(
        address('https://db.satnogs.org/api/tle/', {
          norad_cat_id: n,
          format: 'json',
        }),
      ),
    ),
  );
  if (replies.every((r) => r.status === 'rejected'))
    throw Error('Orbital element providers unavailable');
  const items = replies
    .flatMap((reply) => (reply.status === 'fulfilled' ? rows(reply.value) : []))
    .flatMap((p) => {
      if (!words(q, p.tle0, p.norad_cat_id) || !p.tle1 || !p.tle2) return [];
      const epoch = String(p.tle1).slice(18, 32),
        yy = Number(epoch.slice(0, 2)),
        day = Number(epoch.slice(2)),
        motion = num(String(p.tle2).slice(52, 63).trim());
      if (!/^\d{5}\.\d+$/.test(epoch) || day < 1 || day >= 367) return [];
      const date = new Date(
        Date.UTC(yy >= 57 ? 1900 + yy : 2000 + yy, 0, 1) + (day - 1) * 86400000,
      ).toISOString();
      return [
        record(
          'SatNOGS DB',
          String(p.tle0).replace(/^0\s+/, ''),
          address('https://db.satnogs.org/api/tle/', {
            norad_cat_id: p.norad_cat_id,
            format: 'json',
          }),
          {
            Catalogue: p.norad_cat_id,
            'Element provider': p.tle_source,
            'Inclination (°)': num(String(p.tle2).slice(8, 16).trim()),
            'Orbital period (min)':
              motion && motion > 0 ? number(1440 / motion) : undefined,
          },
          { date, dateLabel: 'Element epoch (UTC)' },
        ),
      ];
    });
  return result(
    items,
    'CelesTrak is unavailable. Showing available SatNOGS orbital elements for selected ' +
      (group === 'stations' ? 'space stations.' : 'weather satellites.'),
  );
}

const fuel = 'https://www.fueleconomy.gov/ws/rest/vehicle/';
const menu = (p: Row): Row[] =>
  Array.isArray(p.menuItem) ? p.menuItem : p.menuItem ? [p.menuItem] : [];
export const industry: Record<string, Lookup> = {
  async efficiency({ make, year, q }) {
    const opts = await json(address(fuel + 'menu/model', { year, make })),
      names = menu(opts)
        .filter((p) => words(q, p.value))
        .slice(0, 6);
    const matches = await Promise.allSettled(
      names.map(async (n) => {
        const o = await json(
          address(fuel + 'menu/options', { year, make, model: n.value }),
        );
        return menu(o)
          .slice(0, 4)
          .map((x) => x.value);
      }),
    );
    if (names.length && matches.every((x) => x.status === 'rejected'))
      throw Error('Vehicle configurations unavailable');
    const ids = [
      ...new Set(
        matches.flatMap((x) => (x.status === 'fulfilled' ? x.value : [])),
      ),
    ].slice(0, 12);
    const got = await Promise.allSettled(ids.map((id) => json(fuel + id)));
    if (ids.length && got.every((x) => x.status === 'rejected'))
      throw Error('Vehicle ratings unavailable');
    return result(
      got.flatMap((x) => {
        if (x.status !== 'fulfilled') return [];
        const p = x.value,
          unit = p.fuelType1 === 'Electricity' ? 'MPGe' : 'MPG';
        return [
          record(
            'US Department of Energy · EPA',
            [p.year, p.make, p.model].join(' '),
            'https://www.fueleconomy.gov/feg/Find.do?action=sbs&id=' + p.id,
            {
              Fuel: p.fuelType1,
              'Combined rating': p.comb08 + ' ' + unit,
              'City rating': p.city08 + ' ' + unit,
              'Highway rating': p.highway08 + ' ' + unit,
              'Electric range (mi)': Number(p.range) > 0 ? p.range : undefined,
              Drive: p.drive,
              Transmission: p.trany,
              'Vehicle class': p.VClass,
              Configuration: p.id,
            },
          ),
        ];
      }),
      matches.some((x) => x.status === 'rejected') ||
        got.some((x) => x.status === 'rejected')
        ? 'Some configurations could not be retrieved.'
        : undefined,
    );
  },
  async modelslist({ make, year }) {
    const api =
        'https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/' +
        encodeURIComponent(make) +
        '/modelyear/' +
        year +
        '?format=json',
      data = await json(api);
    return result(
      rows(data.Results).map((r) =>
        record('NHTSA vPIC', r.Make_Name + ' ' + r.Model_Name, api, {
          'Model year': year,
          'Make ID': r.Make_ID,
          'Model ID': r.Model_ID,
        }),
      ),
    );
  },
  async recalls({ make, model, year }) {
    const url = address('https://api.nhtsa.gov/recalls/recallsByVehicle', {
        make,
        model,
        modelYear: year,
      }),
      data = await json(url);
    return result(
      rows(data.results).map((r) =>
        record(
          'NHTSA',
          r.Component,
          'https://www.nhtsa.gov/recalls?nhtsaId=' + r.NHTSACampaignNumber,
          {
            Manufacturer: r.Manufacturer,
            Campaign: r.NHTSACampaignNumber,
            Vehicle: [year, make, model].join(' '),
            Consequence: r.Consequence,
            Remedy: r.Remedy,
          },
          {
            date: r.ReportReceivedDate?.replace(
              /^(\d\d)\/(\d\d)\/(\d{4})$/,
              '$3-$2-$1',
            ),
            dateLabel: 'Report received',
            description: r.Summary,
          },
        ),
      ),
    );
  },
  async missions({ q }) {
    const data = await json(
      address('https://images-api.nasa.gov/search', {
        q,
        media_type: 'image',
        page_size: 18,
      }),
    );
    return result(
      rows(data.collection.items).map((r) => {
        const p = r.data?.[0] || {};
        return record(
          'NASA Image and Video Library',
          p.title,
          'https://images.nasa.gov/details/' + encodeURIComponent(p.nasa_id),
          {
            Centre: p.center,
            'NASA ID': p.nasa_id,
            Credit: p.photographer || p.secondary_creator,
            Keywords: p.keywords?.slice(0, 5).join(', '),
          },
          {
            description: p.description_508 || p.description,
            date: p.date_created,
            dateLabel: 'Image date',
            image:
              r.links?.find((l: Row) => l.rel === 'preview')?.href ||
              r.links?.[0]?.href,
          },
        );
      }),
    );
  },
  async launches({ q }) {
    const data = await json(
      address('https://ll.thespacedevs.com/2.3.0/launches/upcoming/', {
        limit: 20,
        search: q,
      }),
    );
    return result(
      rows(data.results)
        .filter(
          (p) =>
            !['success', 'failure', 'partial failure'].includes(
              String(p.status?.abbrev).toLowerCase(),
            ),
        )
        .map((p) =>
          record(
            'The Space Devs · Launch Library',
            p.name,
            p.url,
            {
              Agency: p.launch_service_provider?.name,
              Status: p.status?.name,
              Pad: p.pad?.name,
              Location: p.pad?.location?.name,
              'Window opens': p.window_start,
              'Window closes': p.window_end,
            },
            {
              description: p.mission?.description,
              image: p.image?.thumbnail_url || p.image?.image_url,
              date: p.net,
              dateLabel: 'No earlier than',
            },
          ),
        ),
    );
  },
  async satellites({ group, q }) {
    let reading;
    try {
      reading = await satelliteGroup(group);
    } catch {
      return alternateSatellites(group, q);
    }
    return {
      ...result(
        reading.value
          .filter((p) => words(q, p.OBJECT_NAME, p.NORAD_CAT_ID))
          .map((p) =>
            record(
              'CelesTrak',
              p.OBJECT_NAME,
              'https://celestrak.org/satcat/table-satcat.php?CATNR=' +
                p.NORAD_CAT_ID,
              {
                Catalogue: p.NORAD_CAT_ID,
                Designator: p.OBJECT_ID,
                'Inclination (°)': p.INCLINATION,
                'Orbital period (min)':
                  num(p.MEAN_MOTION) && p.MEAN_MOTION > 0
                    ? number(1440 / p.MEAN_MOTION)
                    : undefined,
              },
              { date: p.EPOCH, dateLabel: 'Element epoch (UTC)' },
            ),
          ),
      ),
      checkedAt: new Date(reading.time).toISOString(),
      stale: reading.stale,
    };
  },
};
