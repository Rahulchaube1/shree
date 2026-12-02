import { attachmentName, maxFileBytes, partBytes } from './formats';
import type { File as ChatFile } from '@/components/ChatWindow';
async function send(form: FormData) {
  const r = await fetch('/api/uploads', { method: 'POST', body: form });
  const result = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Object.assign(
      new Error(result.message || 'Upload failed. Please retry.'),
      { scan: result.scan },
    );
  return result;
}
export async function uploadDocument(
  file: File,
  onProgress: (s: string) => void,
): Promise<ChatFile> {
  const path = attachmentName(file.webkitRelativePath || file.name);
  if (file.size > maxFileBytes || !file.size)
    throw new Error('Choose a nonempty file up to 25 MiB.');
  async function upload(f: File, name: string) {
    if (f.size <= 3_500_000) {
      const data = new FormData();
      data.set('files', f);
      data.set('path', name);
      return (await send(data)).files[0];
    }
    const id = crypto.randomUUID();
    const form = (mode: string) => {
      const data = new FormData();
      data.set('mode', mode);
      data.set('id', id);
      data.set('size', String(f.size));
      return data;
    };
    try {
      for (let pos = 0; pos < f.size; pos += partBytes) {
        const data = form('part');
        data.set('index', String(pos / partBytes));
        data.set('files', f.slice(pos, pos + partBytes), 'part');
        await send(data);
        onProgress(
          'Uploading ' +
            name +
            ' · ' +
            Math.round((Math.min(pos + partBytes, f.size) / f.size) * 100) +
            '%',
        );
      }
      const finish = form('finish');
      finish.set('path', name);
      return (await send(finish)).files[0];
    } catch (e) {
      await send(form('cancel')).catch(() => undefined);
      throw e;
    }
  }
  async function recognize() {
    const { documentOCR } = await import('./ocr');
    const text = await documentOCR(file, onProgress);
    const name = path + '.ocr.txt';
    return upload(new File([text], name, { type: 'text/plain' }), name);
  }
  if (/\.(?:png|jpe?g|webp|bmp)$/i.test(path)) return recognize();
  try {
    return await upload(file, path);
  } catch (e) {
    if ((e as { scan?: boolean }).scan) return recognize();
    throw e;
  }
}
