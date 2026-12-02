import UploadManager from '@/lib/uploads/manager';
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[\w-]{1,80}$/.test(id))
    return new Response('Invalid document.', { status: 400 });
  const file = await UploadManager.getFile(id);
  if (!file) return new Response('Document unavailable.', { status: 404 });
  return new Response(file.chunks.map((c) => c.content).join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
}
