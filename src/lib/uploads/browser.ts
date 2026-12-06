import {
  attachmentName,
  isImageFileName,
  maxFileBytes,
  partBytes,
} from './formats';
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

async function buildImagePreviewAndDataUrl(
  file: File,
): Promise<{
  previewUrl: string;
  analysisDataUrl: string;
  width: number;
  height: number;
} | null> {
  if (typeof window === 'undefined') return null;
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image could not be decoded.'));
      el.src = objectUrl;
    });
    const width = img.naturalWidth || 1;
    const height = img.naturalHeight || 1;

    // Small thumbnail for composer tray
    const thumbScale = Math.min(1, 140 / Math.max(width, height));
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = Math.max(1, Math.round(width * thumbScale));
    thumbCanvas.height = Math.max(1, Math.round(height * thumbScale));
    thumbCanvas.getContext('2d')?.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const previewUrl = thumbCanvas.toDataURL('image/jpeg', 0.78);

    // Medium frame for visual intelligence analysis
    const maxScale = Math.min(1, 960 / Math.max(width, height));
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = Math.max(1, Math.round(width * maxScale));
    fullCanvas.height = Math.max(1, Math.round(height * maxScale));
    fullCanvas.getContext('2d')?.drawImage(img, 0, 0, fullCanvas.width, fullCanvas.height);
    const analysisDataUrl = fullCanvas.toDataURL('image/jpeg', 0.8);

    return { previewUrl, analysisDataUrl, width, height };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadDocument(
  file: File,
  onProgress: (s: string) => void,
): Promise<ChatFile> {
  const path = attachmentName(file.webkitRelativePath || file.name);
  if (file.size > maxFileBytes || !file.size)
    throw new Error('Choose a nonempty file up to 25 MiB.');

  async function upload(f: File, name: string, extra?: Partial<ChatFile>): Promise<ChatFile> {
    if (f.size <= 3_500_000) {
      const data = new FormData();
      data.set('files', f);
      data.set('path', name);
      const saved = (await send(data)).files[0] as ChatFile;
      return { ...saved, fileSize: file.size, ...extra };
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
      const saved = (await send(finish)).files[0] as ChatFile;
      return { ...saved, fileSize: file.size, ...extra };
    } catch (e) {
      await send(form('cancel')).catch(() => undefined);
      throw e;
    }
  }

  async function recognizePdfScan(): Promise<ChatFile> {
    const { documentOCR } = await import('./ocr');
    const text = await documentOCR(file, onProgress);
    const name = path + '.ocr.txt';
    return upload(new File([text], name, { type: 'text/plain' }), name);
  }

  async function processImageAttachment(): Promise<ChatFile> {
    onProgress('Analyzing photo / screenshot · ' + path + '…');
    const preview = await buildImagePreviewAndDataUrl(file);

    // 1. Run on-device OCR safely (do not fail if the photo has no text!)
    let ocrText = '';
    try {
      const { documentOCR } = await import('./ocr');
      ocrText = await documentOCR(file, onProgress);
    } catch {
      ocrText = '';
    }

    // 2. Call /api/lens visual analyzer so charts, scenes, products & UI screenshots are richly understood
    let visualSummary = '';
    if (preview?.analysisDataUrl) {
      try {
        onProgress('Understanding visual details · ' + path + '…');
        const res = await fetch('/api/lens', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'analyze',
            mode: 'search',
            text: ocrText,
            imageDataUrl: preview.analysisDataUrl,
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            subject?: string;
            category?: string;
            summary?: string;
            details?: string[];
            extractedText?: string;
          };
          const parts: string[] = [];
          if (payload.subject) parts.push(`Subject: ${payload.subject}`);
          if (payload.category) parts.push(`Category: ${payload.category}`);
          if (payload.summary) parts.push(`Visual Summary: ${payload.summary}`);
          if (Array.isArray(payload.details) && payload.details.length) {
            parts.push('Visual Details:\n- ' + payload.details.join('\n- '));
          }
          if (payload.extractedText && !ocrText) {
            ocrText = payload.extractedText;
          }
          visualSummary = parts.join('\n');
        }
      } catch {
        // Fallback to metadata + OCR cleanly
      }
    }

    const lines = [
      `Attached Image / Screenshot: ${path}`,
      preview ? `Dimensions: ${preview.width}x${preview.height}px` : '',
      `File Type: ${file.type || 'image'} · Size: ${file.size} bytes`,
      visualSummary ? `\n${visualSummary}` : '',
      ocrText.trim() ? `\nExtracted Text (OCR):\n${ocrText.trim()}` : '',
    ].filter(Boolean);

    const syntheticText = lines.join('\n');
    const uploadName = path + '.visual.txt';
    const saved = await upload(
      new File([syntheticText], uploadName, { type: 'text/plain' }),
      uploadName,
      {
        fileName: path,
        fileExtension: path.split('.').pop()?.toLowerCase() || 'img',
        previewUrl: preview?.previewUrl,
        fileSize: file.size,
      },
    );
    return {
      ...saved,
      fileName: path,
      fileExtension: path.split('.').pop()?.toLowerCase() || 'img',
      previewUrl: preview?.previewUrl,
      fileSize: file.size,
    };
  }

  if (isImageFileName(path) || file.type.startsWith('image/')) {
    return processImageAttachment();
  }

  try {
    return await upload(file, path);
  } catch (e) {
    if ((e as { scan?: boolean }).scan) return recognizePdfScan();
    throw e;
  }
}
