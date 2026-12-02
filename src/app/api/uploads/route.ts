import { workspaceStore } from '@/lib/account/service';
import UploadManager, { InvalidUpload } from '@/lib/uploads/manager';
import { maxFileBytes, partBytes } from '@/lib/uploads/formats';
export const runtime = 'nodejs';
export const maxDuration = 120;
type Part = { bytes: string; expiresAt: string };
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const mode = form.get('mode');
    if (!mode) {
      const files = form.getAll('files');
      if (!files.length || files.some((f) => typeof f === 'string'))
        throw new InvalidUpload('Choose a document.');
      const result = [];
      for (const f of files as File[])
        result.push(
          await UploadManager.save(
            Buffer.from(await f.arrayBuffer()),
            String(form.get('path') || f.name),
          ),
        );
      return Response.json({ files: result });
    }
    const id = String(form.get('id')),
      size = Number(form.get('size'));
    if (
      !/^[a-f0-9-]{36}$/i.test(id) ||
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > maxFileBytes
    )
      throw new InvalidUpload('Invalid multipart upload.');
    const store = await workspaceStore(),
      total = Math.ceil(size / partBytes);
    const key = (i: number) => id + ':' + i;
    const clear = () =>
      Promise.all(
        Array.from({ length: total }, (_, i) =>
          store.remove('uploadParts', key(i)),
        ),
      );
    if (mode === 'cancel') {
      await clear();
      return Response.json({ ok: true });
    }
    if (mode === 'part') {
      const part = form.get('files'),
        ix = Number(form.get('index'));
      if (
        !(part instanceof File) ||
        !Number.isInteger(ix) ||
        ix < 0 ||
        ix >= total ||
        part.size !== Math.min(partBytes, size - ix * partBytes)
      )
        throw new InvalidUpload('Incomplete file part.');
      await store.create(
        'uploadParts',
        key(ix),
        {
          bytes: Buffer.from(await part.arrayBuffer()).toString('base64'),
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        },
        id,
      );
      return Response.json({ ok: true });
    }
    if (mode !== 'finish') throw new InvalidUpload('Unknown upload operation.');
    const existing = await UploadManager.getFile(id);
    if (existing)
      return Response.json({
        files: [
          {
            fileId: id,
            fileName: existing.name,
            fileExtension: existing.name.split('.').pop(),
          },
        ],
      });
    const parts: Buffer[] = [];
    for (let i = 0; i < total; i++) {
      const part = await store.get<Part>('uploadParts', key(i));
      if (!part || Date.parse(part.expiresAt) < Date.now())
        throw new InvalidUpload(
          'The upload expired or a part is missing. Select the file again.',
        );
      parts.push(Buffer.from(part.bytes, 'base64'));
    }
    const buffer = Buffer.concat(parts);
    if (buffer.length !== size)
      throw new InvalidUpload('Incomplete file. Select it again.');
    const result = await UploadManager.save(
      buffer,
      String(form.get('path') || ''),
      id,
    );
    await clear();
    return Response.json({ files: [result] });
  } catch (e) {
    const invalid = e instanceof InvalidUpload;
    return Response.json(
      {
        message: invalid
          ? e.message
          : 'Your upload could not be saved. Please retry.',
        scan: invalid && e.message.includes('no text layer'),
      },
      { status: invalid ? 422 : 503 },
    );
  }
}
