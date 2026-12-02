import {
  compatibleServices,
  browse,
  providerOrigin,
  setConnection,
} from '@/lib/models/catalog';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  if (params.has('connections'))
    return Response.json(
      { providers: await compatibleServices() },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  if (params.has('provider'))
    return Response.json({
      origin: await providerOrigin(params.get('provider') || ''),
    });
  return Response.json(await browse(params), {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
export async function POST(req: Request) {
  try {
    const b = await req.json();
    if (
      typeof b.provider !== 'string' ||
      (typeof b.key !== 'string' && b.key !== null)
    )
      return Response.json({ message: 'Invalid connection.' }, { status: 400 });
    await setConnection(b.provider, b.key, b.origin);
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json(
      { message: err instanceof Error ? err.message : 'Connection failed.' },
      { status: 400 },
    );
  }
}
