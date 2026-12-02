import { workspaceStore } from './service';
const CHUNK = 512 * 1024;
export async function saveMedia(asset: string, name: string, bytes: Buffer) {
  const store = await workspaceStore();
  for (let start = 0, i = 0; start < bytes.length; start += CHUNK, i++) {
    await store.create(
      'media',
      name + ':' + i,
      { bytes: bytes.subarray(start, start + CHUNK).toString('base64') },
      asset,
    );
  }
  await store.create('media', name, { size: bytes.length }, asset);
}
export async function readMedia(name: string, range: string | null) {
  const store = await workspaceStore(),
    meta = await store.get<{ size: number }>('media', name);
  if (!meta) return new Response(null, { status: 404 });
  const size = meta.size;
  let start = 0,
    end = size - 1;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m && (m[1] || m[2])) {
      start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
      end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    } else start = size;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      start > end ||
      start >= size
    )
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': 'bytes */' + size },
      });
  }
  const first = Math.floor(start / CHUNK),
    last = Math.floor(end / CHUNK);
  let index = first;
  const stream = new ReadableStream({
    async pull(controller) {
      const part = await store.get<{ bytes: string }>(
        'media',
        name + ':' + index,
      );
      if (!part) {
        controller.error(new Error('Media unavailable'));
        return;
      }
      const bytes = Buffer.from(part.bytes, 'base64');
      controller.enqueue(
        new Uint8Array(
          bytes.subarray(
            index === first ? start % CHUNK : 0,
            index === last ? (end % CHUNK) + 1 : bytes.length,
          ),
        ),
      );
      if (++index > last) controller.close();
    },
  });
  return new Response(stream, {
    status: range ? 206 : 200,
    headers: {
      'Cache-Control': 'private, no-store',
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
      'Content-Length': String(end - start + 1),
      'Content-Type': name.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg',
      ...(range
        ? { 'Content-Range': 'bytes ' + start + '-' + end + '/' + size }
        : {}),
    },
  });
}
