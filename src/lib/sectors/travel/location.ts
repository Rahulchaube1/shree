import { address, json, longCache, type Row } from '../source';
export function distance(a: number, b: number, c: number, d: number) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((c - a) * rad) / 2) ** 2 +
    Math.cos(a * rad) * Math.cos(c * rad) * Math.sin(((d - b) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
type Place = {
  name: string;
  lat: number;
  lon: number;
  country?: string;
  zone?: string;
};
export async function locate(
  place: string,
  region = '',
): Promise<Place | undefined> {
  const geo = await longCache(
    'geocode-v2:' + place.toLowerCase() + ':' + region,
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
            country: p.country_code,
            zone: p.timezone,
            lat: p.latitude,
            lon: p.longitude,
          }
        : null;
    },
  );
  return geo.value || undefined;
}
