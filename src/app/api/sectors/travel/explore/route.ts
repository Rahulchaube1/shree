import { explorer } from '@/lib/sectors/travel/explore';
export const dynamic = 'force-dynamic';
export const maxDuration = 45;
export async function GET(request: Request) {
  const code = (new URL(request.url).searchParams.get('from') || '')
    .trim()
    .toUpperCase();
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  if (!/^[A-Z]{3}$/.test(code))
    return reply({ message: 'Choose an origin airport.' }, 400);
  try {
    const feed = await explorer(code);
    return feed
      ? reply(feed)
      : reply({ message: 'This airport was not found.' }, 404);
  } catch {
    return reply(
      { message: 'The route sources are unavailable. Try refreshing.' },
      503,
    );
  }
}
