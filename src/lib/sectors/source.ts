import { createHash } from 'node:crypto';
import { decodeHTML } from 'entities';
import { JSDOM } from 'jsdom';
import { webURL } from '../discover/model';
import { feedCache } from '../discover/cache';
import type { Fact, RecordItem, Results, Series } from './types';
export type Row = Record<string, any>;
export const ua = 'Qknows/1.0 (+https://qknow.everestqai.com)';
export function address(
  base: string,
  params: Record<string, string | number | undefined> = {},
) {
  const u = new URL(base);
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== '') u.searchParams.set(k, String(v));
  return u.href;
}
export function safe(value: unknown) {
  return typeof value === 'string'
    ? webURL(value.replace(/^http:\/\//i, 'https://'))
    : '';
}
export function plain(raw: unknown, limit = 750) {
  if (typeof raw !== 'string') return '';
  return decodeHTML(
    raw
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' '),
  )
    .replace(/\s+/gu, ' ')
    .trim()
    .slice(0, limit)
    .trim();
}
export function facts(data: Record<string, unknown>): Fact[] {
  return Object.entries(data)
    .filter(
      ([, v]) =>
        v !== null &&
        v !== undefined &&
        v !== '' &&
        (typeof v === 'string' ||
          (typeof v === 'number' && Number.isFinite(v))),
    )
    .map(([label, v]) => ({ label, value: plain(String(v), 450) }))
    .filter((f) => f.value);
}
export function record(
  source: string,
  title: unknown,
  url: unknown,
  data: Record<string, unknown> = {},
  extra: Partial<RecordItem> = {},
): RecordItem {
  const href = safe(url),
    clean = plain(title, 350);
  return {
    ...extra,
    id: createHash('sha256')
      .update([source, href, clean, extra.id || ''].join('|'))
      .digest('hex')
      .slice(0, 24),
    title: clean,
    url: href,
    source,
    facts: facts(data),
    description: plain(extra.description),
    image: safe(extra.image),
    date: extra.date ? plain(extra.date, 60) : undefined,
    links: extra.links
      ?.map((l) => ({ name: plain(l.name, 70), url: safe(l.url) }))
      .filter((l) => l.url),
  };
}
export function rows(v: unknown): Row[] {
  if (!Array.isArray(v))
    throw Error('The source returned an unreadable collection.');
  return v;
}
export function result(
  items: RecordItem[],
  notice?: string,
  limit = 45,
): Results {
  const seen = new Set<string>();
  return {
    items: items
      .filter(
        (r) => r.url && r.title && !seen.has(r.id) && Boolean(seen.add(r.id)),
      )
      .slice(0, limit),
    notice,
  };
}
export const num = (x: unknown) =>
  x === null || x === undefined || x === '' || !Number.isFinite(Number(x))
    ? null
    : Number(x);
export const number = (v: number, precision = 2) =>
  v.toLocaleString('en-US', { maximumFractionDigits: precision });
export const iso = (seconds: unknown) => {
  const n = num(seconds);
  return n !== null && n > 0 && n < 20000000000
    ? new Date(n * 1000).toISOString()
    : undefined;
};
export const words = (needle: string, ...hay: unknown[]) =>
  needle
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((t) =>
      hay
        .map((x) => String(x ?? ''))
        .join(' ')
        .toLowerCase()
        .includes(t),
    );
export function chart(
  name: string,
  unit: string,
  source: string,
  url: string,
  points: { time: string; value: number | null }[],
): Series {
  const valid = new Map<string, number>();
  for (const p of points)
    if (p.time && p.value !== null && Number.isFinite(p.value))
      valid.set(p.time, p.value);
  return {
    name,
    unit,
    source,
    url,
    points: [...valid]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([time, value]) => ({ time, value })),
  };
}
class SourceError extends Error {
  readonly retryMs: number | null;
  constructor(status: number, retryMs: number | null) {
    super('Source HTTP ' + status);
    this.retryMs = retryMs;
  }
}
async function sourceRead<T>(
  url: string,
  init: RequestInit,
  read: (r: Response) => Promise<T>,
): Promise<T> {
  const method = init.method?.toUpperCase() || 'GET',
    retryable = method === 'GET' || method === 'HEAD';
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(url, {
        ...init,
        cache: 'no-store',
        signal: AbortSignal.timeout(10500),
        headers: {
          'User-Agent': ua,
          Accept: 'application/json, application/xml;q=0.9, */*;q=0.5',
          ...init.headers,
        },
      });
      if (!r.ok) {
        const value = r.headers.get('retry-after'),
          wait =
            value === null
              ? 320
              : /^\d+$/.test(value)
                ? Number(value) * 1000
                : Date.parse(value) - Date.now();
        await r.body?.cancel();
        throw new SourceError(
          r.status,
          [408, 429, 500, 502, 503, 504].includes(r.status) &&
            Number.isFinite(wait) &&
            wait <= (r.status === 429 ? 6000 : 2000)
            ? Math.max(r.status === 429 ? 1250 : 100, wait)
            : null,
        );
      }
      return await read(r);
    } catch (e) {
      const wait = e instanceof SourceError ? e.retryMs : 300;
      if (!retryable || attempt > 0 || wait === null) throw e;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}
export function response(url: string, init: RequestInit = {}) {
  return sourceRead(url, init, async (r) => r);
}
export function json(url: string, init: RequestInit = {}): Promise<any> {
  return sourceRead(url, init, (r) => r.json());
}
// Crossref publishes a separate, lower concurrency and request limit for list queries.
let crossrefLists: Promise<void> = Promise.resolve();
export function crossrefList(url: string) {
  const read = crossrefLists.then(() => json(url));
  crossrefLists = read
    .then(
      () => undefined,
      () => undefined,
    )
    .then(() => new Promise<void>((resolve) => setTimeout(resolve, 400)));
  return read;
}

export function body(url: string) {
  return sourceRead(url, {}, (r) => r.text());
}

export async function doc(url: string, xml = false) {
  const text = await body(url);
  if (!text.trim()) throw Error('Source returned an empty document');
  return new JSDOM(text, { contentType: xml ? 'text/xml' : 'text/html' }).window
    .document;
}
export const longCache = feedCache<any>(3600000, 86400000, 48);
