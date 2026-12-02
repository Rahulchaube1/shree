import { watch } from '@/lib/discover/video';
export const dynamic = 'force-dynamic';
export async function GET() {
  const data = await watch();
  return Response.json(data, {
    headers: { 'Cache-Control': 'private, no-store' },
    status: data.items.length ? 200 : 503,
  });
}
