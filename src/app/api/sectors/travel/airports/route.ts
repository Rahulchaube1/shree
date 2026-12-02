import { airports } from '@/lib/sectors/travel/flights';
export const dynamic = 'force-dynamic';
const fold = (v: string) =>
  v
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export async function GET(request: Request) {
  const q = fold((new URL(request.url).searchParams.get('q') || '').trim());
  const headers = { 'Cache-Control': 'private, max-age=300' };
  if (q.length < 2 || q.length > 65)
    return Response.json({ items: [] }, { headers });
  try {
    const rank = (p: Record<string, string>) => {
      if (p.iata.toLowerCase() === q) return 0;
      if (fold(p.city || '') === q) return 1;
      if (p.iata.toLowerCase().startsWith(q)) return 2;
      if (fold(p.city || '').startsWith(q)) return 3;
      return 4;
    };
    const entries = Object.values(await airports())
      .filter((p) =>
        fold([p.iata, p.city, p.name, p.country].join(' ')).includes(q),
      )
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
      .slice(0, 12);
    return Response.json(
      {
        items: entries.map((p) => ({
          code: p.iata,
          name: p.city || p.name,
          airport: p.name,
          country: p.country,
          lat: p.lat,
          lon: p.lon,
          label: [p.name, p.city, p.country].filter(Boolean).join(' · '),
        })),
      },
      { headers },
    );
  } catch {
    return Response.json(
      { items: [], message: 'Airport suggestions unavailable.' },
      { status: 503 },
    );
  }
}
