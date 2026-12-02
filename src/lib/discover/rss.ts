import { createHash } from 'node:crypto';
import { feedCache } from './cache';
import { SaxesParser } from 'saxes';
import { decodeHTML } from 'entities';
import type { Article, Report, Topic } from './model';
import { validDate, webURL, matchTopics, topics } from './model';
import { matchesHost, type Source } from './catalog';

export const DAY = 86400000;
export function storyId(url: string) {
  return createHash('sha256').update(url).digest('hex').slice(0, 32);
}
function plain(raw: string) {
  return decodeHTML(raw.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/gu, ' ')
    .trim();
}
function reportTitle(value: string, outlet: string) {
  const title = plain(value);
  return title.endsWith(' - ' + outlet)
    ? title.slice(0, -outlet.length - 3)
    : title;
}
function indexLinks(html: string): Report[] {
  const result: Report[] = [];
  for (const match of html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    const anchor =
      /<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i.exec(match[1]);
    const outlet = /<font\b[^>]*>([\s\S]*?)<\/font>/i.exec(match[1]);
    if (!anchor || !outlet) continue;
    const source = plain(outlet[1]).slice(0, 120),
      url = webURL(decodeHTML(anchor[1])),
      title = reportTitle(anchor[2], source);
    if (title && source && matchesHost(url, ['news.google.com']))
      result.push({ title, source, url, publishedAt: null });
    if (result.length >= 10) break;
  }
  return result;
}
const fields = new Set([
  'title',
  'link',
  'source',
  'pubdate',
  'published',
  'updated',
  'dc:date',
  'description',
  'summary',
  'category',
]);
type Entry = {
  text: Record<string, string>;
  sourceURL: string;
  image: string;
  width: number;
};
function article(e: Entry, s: Source, now: number): Article | null {
  const f = e.text,
    index = s.id.startsWith('google-');
  const source = index ? plain(f.source || '').slice(0, 120) : s.name;
  let raw = (f.link || '').trim();
  if (raw.startsWith('http://')) raw = 'https://' + raw.slice(7);
  const url = webURL(raw),
    title = reportTitle(f.title || '', source).slice(0, 500);
  const publishedAt = validDate(
    f.pubdate || f.published || f['dc:date'] || f.updated,
    now,
    (s.topic === 'fact-checks' ? 45 : 7) * DAY,
  );
  if (!url || !source || !title || !publishedAt || !matchesHost(url, s.hosts))
    return null;
  const description = f.description || f.summary || '';
  const topic =
    s.topic !== 'general' && Object.hasOwn(topics, s.topic)
      ? (s.topic as Topic)
      : matchTopics(title + ' ' + (f.category || ''))[0] || 'general';
  const thumbnail =
    e.image ||
    webURL(
      decodeHTML(/<img\b[^>]*\bsrc=["']([^"']+)/i.exec(description)?.[1] || ''),
    );
  return {
    id: storyId(url),
    title,
    source,
    url,
    publishedAt,
    topic,
    content: index ? '' : plain(description).slice(0, 360),
    thumbnail,
    via: index ? 'index' : 'publisher',
    sourceUrl: index ? webURL(e.sourceURL) : new URL(url).origin,
    feedUrl: s.url,
    related: index ? indexLinks(description).filter((r) => r.url !== url) : [],
  };
}
// The same incremental parser reads small feeds and multi-megabyte publisher feeds.
// Stop downloading once enough complete, dated entries have been read.
export function makeParser(s: Source, now = Date.now(), max = 24) {
  const parser = new SaxesParser(),
    items: Article[] = [],
    stack: string[] = [];
  let current: Entry | null = null,
    depth = 0,
    rootSeen = false,
    processed = 0;
  parser.on('opentag', (tag) => {
    const name = tag.name.toLowerCase(),
      attrs = tag.attributes as Record<string, string>;
    stack.push(name);
    if (stack.length === 1)
      rootSeen = ['rss', 'feed', 'rdf:rdf'].includes(name);
    if (!current && (name === 'entry' || name === 'item')) {
      current = { text: {}, sourceURL: '', image: '', width: -1 };
      depth = stack.length;
      return;
    }
    if (!current) return;
    if (name === 'source' && stack.length === depth + 1)
      current.sourceURL = attrs.url || '';
    if (
      name === 'link' &&
      stack.length === depth + 1 &&
      attrs.href &&
      (!attrs.rel || attrs.rel === 'alternate')
    )
      current.text.link = attrs.href;
    if (
      name === 'media:thumbnail' ||
      (name === 'media:content' &&
        (attrs.medium === 'image' ||
          attrs.type?.startsWith('image/') ||
          /\.(?:jpe?g|webp|png)(?:[?#]|$)/i.test(attrs.url || ''))) ||
      (name === 'enclosure' && attrs.type?.startsWith('image/'))
    ) {
      const image = webURL(attrs.url),
        width = Number(attrs.width) || 400;
      if (image && width > current.width) {
        current.image = image;
        current.width = width;
      }
    }
  });
  const append = (text: string) => {
    if (!current || stack.length !== depth + 1) return;
    const key = stack[depth];
    if (!fields.has(key)) return;
    const prev = current.text[key] || '';
    if (prev.length < 32000)
      current.text[key] = prev + text.slice(0, 32000 - prev.length);
  };
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', () => {
    if (current && stack.length === depth) {
      processed++;
      const a = article(current, s, now);
      if (a && items.length < max) items.push(a);
      current = null;
    }
    stack.pop();
  });
  return {
    items,
    write: (s: string) => parser.write(s),
    done: () => items.length >= max || processed >= 100,
    close: () => {
      parser.close();
      if (!rootSeen) throw Error('Invalid feed');
    },
  };
}
export async function readRSS(s: Source) {
  const r = await fetch(s.url, {
    cache: 'no-store',
    headers: {
      'User-Agent':
        'Qknows Discover/1.0 (+https://qknow.everestqai.com/discover)',
      Accept:
        'application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.5',
    },
    signal: AbortSignal.timeout(8500),
  });
  if (!r.ok || !r.body) throw Error('Feed unavailable');
  const reader = r.body.getReader(),
    parser = makeParser(s),
    decoder = new TextDecoder();
  let bytes = 0;
  try {
    while (!parser.done()) {
      const part = await reader.read();
      if (part.done) {
        parser.write(decoder.decode());
        parser.close();
        break;
      }
      bytes += part.value.length;
      if (bytes > 8 * 1024 * 1024) throw Error('Feed exceeds read limit');
      parser.write(decoder.decode(part.value, { stream: true }));
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return parser.items;
}

const cachedRSS = feedCache<Article[]>(65000, 30 * 60000, 320);
export const publisherFeed = (s: Source) => cachedRSS(s.url, () => readRSS(s));
