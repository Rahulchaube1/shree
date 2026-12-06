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
  if (ext === 'rtf') {
    const raw = buffer.toString('utf8');
    const cleaned = raw
      .replace(/\\par[d]?/g, '\n')
      .replace(/\\tab/g, '\t')
      .replace(/\\'[0-9a-fA-F]{2}/g, ' ')
      .replace(/\\[a-z]+-?\d* ?/gi, '')
      .replace(/[{}]/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (cleaned) return cleaned.slice(0, maxText);
  }
  if (/^(?:exe|dll|so|dylib|dmg|pkg|msi|bat|cmd)$/i.test(ext)) {
    throw new InvalidUpload(
      'Executable binaries cannot be attached for security reasons.',
    );
  }
  try {
    const utf16 =
      buffer[0] === 255 && buffer[1] === 254
        ? 'utf-16le'
        : buffer[0] === 254 && buffer[1] === 255
          ? 'utf-16be'
          : 'utf-8';
    const text = new TextDecoder(utf16, { fatal: true }).decode(buffer);
    if (!/[\u0000-\u0008\u000e-\u001f]/.test(text) && text.trim()) {
      return text;
    }
  } catch {
    // Fall through to legacy Office / readable text extraction below
  }

  // Fallback for legacy .doc/.xls/.ppt or arbitrary binary attachments: extract printable runs + metadata
  const latin = buffer.toString('latin1');
  const runs = latin.match(/[A-Za-z0-9][A-Za-z0-9\s.,:;!?@#$%&*()_+=\-/'"[\]{}]{5,}/g) || [];
  const extracted = runs
    .map((r) => r.replace(/\s+/g, ' ').trim())
    .filter((r) => r.length >= 6 && /[A-Za-z]{3,}/.test(r))
    .slice(0, 600)
    .join('\n')
    .slice(0, maxText - 400);

  return [
    `Attached File: ${name}`,
    `Extension: .${ext || 'file'} · Size: ${buffer.length} bytes`,
    extracted
      ? `\nExtracted Readable Content:\n${extracted}`
      : '\nNote: Binary or media file with no embedded plain-text layer.',
  ].join('\n');
}
