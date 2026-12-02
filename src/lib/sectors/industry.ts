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
    const data = await json(
      address('https://celestrak.org/NORAD/elements/gp.php', {
        GROUP: group,
        FORMAT: 'JSON',
      }),
    );
    return result(
      rows(data)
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
    );
  },
};
