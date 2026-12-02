import { discover } from '@/lib/discover/feed';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    const data = await discover(new URL(request.url).searchParams);
    return Response.json(data, {
      headers: { 'Cache-Control': 'private, no-store' },
      status: !data.usedSources && data.unavailable.length ? 503 : 200,
    });
  } catch {
    return Response.json(
      { message: 'The news feeds could not be reached. Please try again.' },
      { status: 503 },
    );
  }
}
