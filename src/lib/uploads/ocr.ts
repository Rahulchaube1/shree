import { maxText } from './formats';
export async function documentOCR(file: File, progress: (s: string) => void) {
  progress('Reading text in ' + file.name + '…');
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: new URL('tesseract.js/dist/worker.min.js', import.meta.url)
      .href,
    corePath: new URL(
      'tesseract.js-core/tesseract-core-lstm.wasm.js',
      import.meta.url,
    ).href,
    langPath: new URL('/ocr/', window.location.origin).href,
  });
  try {
    let text = '';
    if (/\.pdf$/i.test(file.name)) {
      const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
      pdf.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
        import.meta.url,
      ).href;
      const doc = await pdf.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false,
      }).promise;
      try {
        if (doc.numPages > 40)
          throw new Error(
            'Split scanned PDFs into batches of up to 40 pages for OCR.',
          );
        for (let n = 1; n <= doc.numPages; n++) {
          progress('Reading scanned page ' + n + ' of ' + doc.numPages + '…');
          const page = await doc.getPage(n),
            bounds = page.getViewport({ scale: 1 });
          const vp = page.getViewport({
            scale: Math.min(2, 2000 / Math.max(bounds.width, bounds.height)),
          });
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(vp.width);
          canvas.height = Math.ceil(vp.height);
          await page.render({ canvas, viewport: vp }).promise;
          text += (await worker.recognize(canvas)).data.text + '\n';
          canvas.width = canvas.height = 0;
          page.cleanup();
          if (text.length > maxText)
            throw new Error('Split this scan into smaller sections.');
        }
      } finally {
        await doc.destroy();
      }
    } else text = (await worker.recognize(file)).data.text;
    if (!text.trim())
      throw new Error('No readable text was recognized in this image.');
    return text;
  } finally {
    await worker.terminate();
  }
}
