import { readFields, sectorBySlug } from '@/lib/sectors/catalog';
import { lookup, verify } from '@/lib/sectors/service';
export const dynamic = 'force-dynamic';
export const maxDuration = 45;
const send = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
export async function GET(
  request: Request,
  { params }: { params: Promise<{ sector: string }> },
) {
  const s = sectorBySlug((await params).sector);
  if (!s) return send({ message: 'Sector not found.' }, 404);
  const p = new URL(request.url).searchParams,
    id = p.get('tool') ?? s.modes[0].id,
    m = s.modes.find((m) => m.id === id);
  if (!m) return send({ message: 'Choose a tool from this sector.' }, 400);
  let values;
  try {
    values = readFields(m, p);
  } catch (e) {
    return send(
      { message: e instanceof Error ? e.message : 'Invalid search.' },
      400,
    );
  }
  try {
    if (p.has('check') || p.has('snapshot')) {
      const id = p.get('check') || '',
        snapshot = p.get('snapshot') || '';
      if (!/^[a-f0-9]{24}$/.test(id) || !/^[a-f0-9]{64}$/.test(snapshot))
        return send({ message: 'Invalid source record.' }, 400);
      return send(
        await verify(m, values, id, snapshot, p.get('sourceKey') || undefined),
      );
    }
    return send(await lookup(s.slug, m, values));
  } catch (e) {
    const cause =
      e instanceof Error
        ? e.name +
          ' ' +
          (e.message.match(/Source HTTP \d{3}/)?.[0] || 'source read failed')
        : 'source read failed';
    console.warn('Sector source unavailable', s.slug, m.id, cause);
    return send(
      {
        message:
          m.source +
          ' could not return these records. Try refreshing in a moment.',
      },
      503,
    );
  }
}
