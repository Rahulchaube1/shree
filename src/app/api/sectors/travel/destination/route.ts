import { airports } from '@/lib/sectors/travel/flights';
import { address, json, longCache } from '@/lib/sectors/source';
import { distance } from '@/lib/sectors/travel/location';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const code = (
    new URL(request.url).searchParams.get('code') || ''
  ).toUpperCase();
  if (!/^[A-Z]{3}$/.test(code))
    return Response.json({ message: 'Choose an airport.' }, { status: 400 });
  try {
    const a = (await airports())[code];
    if (!a)
      return Response.json({ message: 'Unknown airport.' }, { status: 404 });
    const result = await longCache('explore-city-brief:' + code, async () => {
      const [guide, wx] = await Promise.allSettled([
        json(
          'https://en.wikivoyage.org/api/rest_v1/page/summary/' +
            encodeURIComponent(a.city || a.name),
        ),
        json(
          address(
            'https://api.met.no/weatherapi/locationforecast/2.0/compact',
            { lat: a.lat.toFixed(3), lon: a.lon.toFixed(3) },
          ),
        ),
      ]);
      const g = guide.status === 'fulfilled' ? guide.value : null,
        p = wx.status === 'fulfilled' ? wx.value.properties : null;
      const valid =
        g &&
        g.type === 'standard' &&
        g.coordinates &&
        distance(a.lat, a.lon, g.coordinates.lat, g.coordinates.lon) < 130;
      const weather = (p?.timeseries || []).find(
        (t: { time: string }) => Date.parse(t.time) >= Date.now() - 3600000,
      );
      const raw = g?.thumbnail?.source;
      let image, credit;
      if (
        valid &&
        raw?.startsWith('https://upload.wikimedia.org/wikipedia/commons/')
      ) {
        const bits = new URL(raw).pathname.split('/'),
          n = bits[bits.length - (bits.includes('thumb') ? 2 : 1)];
        image = raw;
        credit = 'https://commons.wikimedia.org/wiki/File:' + n;
      }
      return {
        guide: valid
          ? {
              title: g.title,
              summary: g.extract,
              url: g.content_urls?.desktop?.page,
              image,
              credit,
            }
          : null,
        weather: weather
          ? {
              time: weather.time,
              issued: p.meta?.updated_at,
              celsius: weather.data?.instant?.details?.air_temperature,
              conditions: weather.data?.next_1_hours?.summary?.symbol_code
                ?.replace(/_(day|night|polartwilight)$/, '')
                .replaceAll('_', ' '),
              url: address(
                'https://api.met.no/weatherapi/locationforecast/2.0/compact',
                { lat: a.lat.toFixed(3), lon: a.lon.toFixed(3) },
              ),
            }
          : null,
      };
    });
    return Response.json(
      { ...result.value, stale: result.stale },
      { headers: { 'Cache-Control': 'private, max-age=180' } },
    );
  } catch {
    return Response.json(
      { message: 'Destination guide is unavailable.' },
      { status: 503 },
    );
  }
}
