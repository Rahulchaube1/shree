import JSZip from 'jszip';
import { JSDOM } from 'jsdom';
import { maxText } from './formats';
export class InvalidUpload extends Error {}
const office = new Set(['docx', 'pptx', 'xlsx', 'odt', 'ods', 'odp']);

async function officeText(buffer: Buffer, ext: string) {
  const zip = await JSZip.loadAsync(buffer);
  let remaining = 32_000_000;
  async function xml(path: string) {
    const file = zip.file(path);
    if (!file)
      throw new InvalidUpload(
        'This document is missing a required Office file.',
      );
    const declared = (
      file as unknown as { _data?: { uncompressedSize?: number } }
    )._data?.uncompressedSize;
    if (declared == null || declared > remaining)
      throw new InvalidUpload('The expanded Office document is too large.');
    remaining -= declared;
    const raw = await file.async('string');
    if (/<!DOCTYPE/i.test(raw))
      throw new InvalidUpload(
        'This document contains an unsupported XML declaration.',
      );
    return new JSDOM(raw, { contentType: 'text/xml' }).window;
  }
  const files = Object.keys(zip.files);
  const paths =
    ext === 'docx'
      ? ['word/document.xml']
      : ext === 'pptx'
        ? files.filter((s) => /^ppt\/slides\/slide\d+\.xml$/.test(s))
        : ext === 'xlsx'
          ? files.filter((s) => /^xl\/worksheets\/sheet\d+\.xml$/.test(s))
          : ['content.xml'];
  if (!paths.length || paths.length > 500)
    throw new InvalidUpload(
      'The document has no readable pages or too many sheets.',
    );
  paths.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const strings: string[] = [];
  if (ext === 'xlsx' && zip.file('xl/sharedStrings.xml')) {
    const win = await xml('xl/sharedStrings.xml');
    try {
      for (const si of Array.from(
        win.document.getElementsByTagNameNS('*', 'si'),
      ))
        strings.push(si.textContent || '');
    } finally {
      win.close();
    }
  }
  const lines: string[] = [];
  let size = 0;
  for (const path of paths) {
    const win = await xml(path);
    try {
      for (const el of Array.from(
        win.document.getElementsByTagNameNS('*', ext === 'xlsx' ? 'row' : 'p'),
      )) {
        const text =
          ext === 'xlsx'
            ? Array.from(el.getElementsByTagNameNS('*', 'c'))
                .map((c) => {
                  const v =
                    c.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? '';
                  return (
                    (c.getAttribute('r') || '') +
                    ' ' +
                    (c.getAttribute('t') === 's'
                      ? strings[Number(v)] || ''
                      : c.getAttribute('t') === 'inlineStr'
                        ? c.textContent || ''
                        : v)
                  );
                })
                .join('\t')
            : el.textContent || '';
        if (text.trim()) {
          if ((size += text.length + 1) > maxText)
            throw new InvalidUpload(
              'Split this document into smaller sections.',
            );
          lines.push(text);
        }
      }
    } finally {
      win.close();
    }
  }
  return lines.join('\n');
}
export async function extractText(buffer: Buffer, name: string) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf' || buffer.subarray(0, 5).toString() === '%PDF-') {
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText({ pageJoiner: '' });
      const text = result.pages
        .map((p) => p.text.trim())
        .filter(Boolean)
        .join('\n\n');
      if (!text)
        throw new InvalidUpload(
          'This PDF has no text layer. Attach an OCR copy or export it as text.',
        );
      return text;
    } finally {
      await parser.destroy();
    }
  }
  if (office.has(ext)) return officeText(buffer, ext);
  if (
    /^(?:jpg|jpeg|png|gif|webp|bmp|tif|tiff|zip|exe|mp4|mov|mp3|doc|xls|ppt)$/.test(
      ext,
    )
  )
    throw new InvalidUpload(
      'Choose text, PDF or a modern Office document. Extract archives before attaching a folder.',
    );
  try {
    const utf16 =
      buffer[0] === 255 && buffer[1] === 254
        ? 'utf-16le'
        : buffer[0] === 254 && buffer[1] === 255
          ? 'utf-16be'
          : 'utf-8';
    const text = new TextDecoder(utf16, { fatal: true }).decode(buffer);
    if (/[\u0000-\u0008\u000e-\u001f]/.test(text)) throw new Error();
    return text;
  } catch {
    throw new InvalidUpload('This file has no readable document text.');
  }
}
