import { readMedia } from '@/lib/account/media';
export const dynamic = 'force-dynamic';
export async function GET(
  req: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  if (!/^[\w-]+\.(?:jpg|mp4)$/.test(name))
    return new Response(null, { status: 404 });
  return readMedia(name, req.headers.get('range'));
}
