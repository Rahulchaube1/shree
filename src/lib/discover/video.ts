import { publisherFeed } from './rss';
import { sources } from './catalog';
import { webURL, validDate, type Video, type Article } from './model';
import { feedCache } from './cache';
type Channel = { id: string; source: string; title: string; url: string };
const channels: Channel[] = [
  {
    id: 'aje',
    source: 'Al Jazeera English',
    title: 'Al Jazeera English',
    url: 'https://www.aljazeera.com/video/live',
  },
  {
    id: 'india',
    source: 'India Today',
    title: 'India Today TV',
    url: 'https://www.indiatoday.in/livetv',
  },
  {
    id: 'euronews',
    source: 'Euronews',
    title: 'Euronews English',
    url: 'https://www.euronews.com/live',
  },
  {
    id: 'ndtv',
    source: 'NDTV',
    title: 'NDTV 24×7',
    url: 'https://www.ndtv.com/livetv-ndtv24x7',
  },
];
const cache = feedCache<Video[]>(55000, 15 * 60000, 12);
function objects(value: unknown): Record<string, any>[] {
  if (Array.isArray(value)) return value.flatMap(objects);
  if (!value || typeof value !== 'object') return [];
  const row = value as Record<string, any>;
  if ([row['@type']].flat().includes('VideoObject')) return [row];
  return Object.values(row)
    .filter((v) => typeof v === 'object')
    .flatMap(objects);
}
export function playerURL(raw: unknown, channel: string) {
  const safe = webURL(raw);
  if (!safe) return null;
  const u = new URL(safe);
  if (
    ['www.youtube.com', 'www.youtube-nocookie.com', 'youtube.com'].includes(
      u.hostname,
    ) &&
    /^\/embed\/[A-Za-z0-9_-]{11}$/.test(u.pathname)
  )
    return 'https://www.youtube-nocookie.com' + u.pathname;
  if (
    channel === 'euronews' &&
    u.origin === 'https://www.euronews.com' &&
    u.pathname === '/embed/live'
  )
    return u.origin + u.pathname;
  if (
    channel === 'aje-clip' &&
    u.hostname === 'players.brightcove.net' &&
    /^\/665003303001\/[a-zA-Z0-9_-]+\/index\.html$/.test(u.pathname)
  ) {
    const id = u.searchParams.get('videoId');
    if (id && /^\d+$/.test(id)) return u.origin + u.pathname + '?videoId=' + id;
  }
  if (
    channel === 'india' &&
    u.hostname === 'feeds.intoday.in' &&
    u.pathname === '/livetv/ver-3-0/' &&
    u.searchParams.get('id') === 'livetv-it'
  ) {
    u.searchParams.set('autostart', '0');
    return u.href;
  }
  return null;
}
function videoObjects(html: string) {
  const rows: Record<string, any>[] = [];
  for (const m of html.matchAll(
    /<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi,
  )) {
    try {
      rows.push(...objects(JSON.parse(m[1])));
    } catch {
      /* Publishers can include unrelated malformed schema blocks. */
    }
  }
  return rows;
}
export function channelListing(html: string, ch: Channel, now: number): Video {
  const rows = videoObjects(html);
  const listing: Video = {
    id: ch.id,
    title: ch.title,
    url: ch.url,
    source: ch.source,
    checkedAt: new Date(now).toISOString(),
    publishedAt: null,
    thumbnail: '',
    embed: null,
    status: 'channel',
    evidence:
      'Official channel. An active broadcast window could not be confirmed.',
  };
  for (const row of rows) {
    const embed = playerURL(row.embedUrl || row.embedURL, ch.id);
    if (
      (ch.id === 'india' &&
        embed?.startsWith('https://feeds.intoday.in/livetv/')) ||
      (ch.id === 'euronews' && embed === 'https://www.euronews.com/embed/live')
    )
      listing.embed = embed;
    if (!listing.thumbnail)
      listing.thumbnail = webURL(
        Array.isArray(row.thumbnailUrl)
          ? row.thumbnailUrl[0]
          : row.thumbnailUrl,
      );
    for (const ev of [row.publication || []].flat()) {
      if (
        !ev ||
        ev['@type'] !== 'BroadcastEvent' ||
        !['true', 'http://schema.org/true', 'https://schema.org/true'].includes(
          String(ev.isLiveBroadcast).toLowerCase(),
        )
      )
        continue;
      const start = Date.parse(ev.startDate),
        end = Date.parse(ev.endDate);
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start > now ||
        end <= now
      )
        continue;
      return {
        ...listing,
        status: 'live',
        embed,
        until: new Date(end).toISOString(),
        evidence:
          'The broadcaster lists a live event covering the current time.',
      };
    }
  }
  return listing;
}
async function request(url: string, kind: 'json' | 'html') {
  const r = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; Qknows Discover/1.0)',
      Accept: kind === 'json' ? 'application/json' : 'text/html',
    },
  });
  if (!r.ok) throw Error('Channel unavailable');
  return r;
}
const clipsURL =
  'https://api.dailymotion.com/user/euronews-en/videos?sort=recent&fields=id,title,created_time,owner.username,owner.id,mode,onair,allow_embed,status,url,thumbnail_480_url&limit=10';
export function clipsFrom(list: Record<string, any>[], now: number): Video[] {
  return list.flatMap((row) => {
    const id = String(row.id),
      url = webURL(row.url),
      publishedAt = validDate(
        new Date(Number(row.created_time) * 1000).toUTCString(),
        now,
        7 * 86400000,
      );
    if (
      row['owner.username'] !== 'euronews-en' ||
      row['owner.id'] !== 'xm13vs' ||
      row.status !== 'published' ||
      row.mode !== 'vod' ||
      row.onair === true ||
      !publishedAt ||
      !row.title ||
      !/^x[a-z0-9]+$/i.test(id) ||
      url !== 'https://www.dailymotion.com/video/' + id
    )
      return [];
    return [
      {
        id: 'dm-' + id,
        title: String(row.title).slice(0, 260),
        source: 'Euronews',
        url,
        embed:
          row.allow_embed === true
            ? 'https://geo.dailymotion.com/player.html?video=' + id
            : null,
        thumbnail: webURL(row.thumbnail_480_url),
        publishedAt,
        checkedAt: new Date(now).toISOString(),
        status: 'video' as const,
        evidence: 'Published on the official Euronews English video channel.',
      },
    ];
  });
}
const clipCache = feedCache<Video>(30 * 60000, 2 * 3600000, 40);
async function newsfeedClip(a: Article): Promise<Video> {
  const item: Video = {
    id: 'aje-' + a.id,
    title: a.title,
    source: a.source,
    url: a.url,
    embed: null,
    thumbnail: a.thumbnail,
    publishedAt: a.publishedAt,
    checkedAt: new Date().toISOString(),
    status: 'video',
    evidence: 'Published in Al Jazeera’s NewsFeed video series.',
  };
  try {
    const result = await clipCache(a.url, async () => {
      const rows = videoObjects(await (await request(a.url, 'html')).text());
      const row = rows.find(
        (r) =>
          r.publisher?.['@id'] === 'https://www.aljazeera.com#Organization' &&
          r.name === a.title,
      );
      if (!row) return item;
      return {
        ...item,
        embed: playerURL(row.embedUrl, 'aje-clip'),
        thumbnail: webURL([row.thumbnailUrl].flat()[0]) || item.thumbnail,
        publishedAt:
          validDate(row.uploadDate, Date.now(), 7 * 86400000) ||
          item.publishedAt,
      };
    });
    return result.value;
  } catch {
    return item;
  }
}
export async function watch() {
  const desks = [
    ...channels.map((ch) => ({
      key: ch.source,
      read: async () => [
        channelListing(
          await (await request(ch.url, 'html')).text(),
          ch,
          Date.now(),
        ),
      ],
    })),
    {
      key: 'Al Jazeera NewsFeed',
      read: async () => {
        const feed = await publisherFeed(sources.find((s) => s.id === 'aj')!);
        return Promise.all(
          feed.value
            .filter((a) =>
              a.url.startsWith('https://www.aljazeera.com/video/newsfeed/'),
            )
            .slice(0, 3)
            .map(newsfeedClip),
        );
      },
    },
    {
      key: 'Euronews videos',
      read: async () => {
        const data = await (await request(clipsURL, 'json')).json();
        if (!Array.isArray(data.list)) throw Error('Invalid video index');
        return clipsFrom(data.list, Date.now());
      },
    },
  ];
  const results = await Promise.allSettled(
    desks.map((s) => cache(s.key, s.read)),
  );
  const items: Video[] = [],
    unavailable: string[] = [];
  let lastCheck = 0;
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      unavailable.push(desks[i].key);
      return;
    }
    lastCheck = Math.max(lastCheck, r.value.time);
    if (r.value.stale) unavailable.push(desks[i].key);
    for (const v of r.value.value) {
      if (
        v.status === 'video' &&
        !validDate(v.publishedAt || '', Date.now(), 7 * 86400000)
      )
        continue;
      items.push(
        v.status === 'live' && r.value.stale
          ? {
              ...v,
              status: 'channel',
              embed: null,
              evidence:
                'The broadcaster could not be rechecked. Open the channel for its current programme.',
            }
          : v,
      );
    }
  });
  const recent = items
    .filter((v) => v.status === 'video')
    .sort((a, b) => Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!));
  return {
    items: [...items.filter((v) => v.status !== 'video'), ...recent],
    unavailable,
    checkedAt: new Date(lastCheck || Date.now()).toISOString(),
  };
}
