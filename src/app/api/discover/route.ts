import { searchSearxng } from '@/lib/searxng';
import { getSearxngURL } from '@/lib/config/serverRegistry';

const websitesForTopic = {
  tech: {
    query: ['technology news', 'latest tech', 'AI', 'science and innovation'],
    links: ['techcrunch.com', 'wired.com', 'theverge.com'],
    rss: [
      { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml' },
      { name: 'Wired', url: 'https://www.wired.com/feed/rss' },
      { name: 'BBC Technology', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
      { name: 'BBC Science', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
    ],
  },
  finance: {
    query: ['finance news', 'economy', 'stock market', 'investing'],
    links: ['bloomberg.com', 'cnbc.com', 'marketwatch.com'],
    rss: [
      { name: 'BBC Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
      { name: 'The Guardian Business', url: 'https://www.theguardian.com/business/rss' },
    ],
  },
  art: {
    query: ['art news', 'culture', 'modern art', 'cultural events'],
    links: ['artnews.com', 'hyperallergic.com', 'theartnewspaper.com'],
    rss: [
      { name: 'The Guardian Art', url: 'https://www.theguardian.com/artanddesign/rss' },
      { name: 'BBC Arts & Culture', url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml' },
    ],
  },
  sports: {
    query: ['sports news', 'latest sports', 'cricket football tennis'],
    links: ['espn.com', 'bbc.com/sport', 'skysports.com'],
    rss: [
      { name: 'BBC Sport', url: 'https://feeds.bbci.co.uk/sport/rss.xml' },
      { name: 'The Guardian Sport', url: 'https://www.theguardian.com/sport/rss' },
    ],
  },
  entertainment: {
    query: ['entertainment news', 'movies', 'TV shows', 'celebrities'],
    links: ['hollywoodreporter.com', 'variety.com', 'deadline.com'],
    rss: [
      { name: 'Variety', url: 'https://variety.com/feed/' },
      { name: 'BBC Entertainment', url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml' },
    ],
  },
};

type Topic = keyof typeof websitesForTopic;

interface DiscoverArticle {
  title: string;
  content: string;
  url: string;
  thumbnail: string;
  source?: string;
  publishedAt?: string;
}

const rssCache = new Map<string, { ts: number; items: DiscoverArticle[] }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

const cleanXmlText = (raw: string): string =>
  raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#8217;/g, '’')
    .replace(/&#8216;/g, '‘')
    .replace(/&#8220;/g, '“')
    .replace(/&#8221;/g, '”')
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&#038;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const extractImageFromEntry = (entry: string): string => {
  const mediaMatches = [
    ...entry.matchAll(/<media:content[^>]*url=["']([^"']+)["'][^>]*>/gi),
    ...entry.matchAll(/<media:thumbnail[^>]*url=["']([^"']+)["'][^>]*>/gi),
    ...entry.matchAll(/<enclosure[^>]*url=["']([^"']+)["'][^>]*>/gi),
    ...entry.matchAll(/<img[^>]*src=["']([^"']+)["'][^>]*>/gi),
  ];

  // Prefer widest/highest-res image when multiple media tags exist
  let bestUrl = '';
  let bestScore = -1;
  for (const m of mediaMatches) {
    const url = m[1]?.replace(/&amp;/g, '&');
    if (!url || !url.startsWith('http')) continue;
    if (/\.svg(\?|$)|pixel|tracker|avatar|logo|1x1/i.test(url)) continue;
    const widthMatch = m[0].match(/width=["'](\d+)["']/i);
    const width = widthMatch ? parseInt(widthMatch[1], 10) : 400;
    const score = width + (url.includes('ichef.bbci.co.uk') ? 100 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestUrl = url;
    }
  }

  // Upgrade BBC low-res thumbnail URL to sharp 800px editorial image
  if (bestUrl.includes('ichef.bbci.co.uk') && bestUrl.includes('/240/')) {
    bestUrl = bestUrl.replace('/240/', '/800/');
  }

  return bestUrl;
};

const parseRssFeed = async (
  feedUrl: string,
  sourceName: string,
): Promise<DiscoverArticle[]> => {
  try {
    const res = await fetch(feedUrl, {
      headers: { 'User-Agent': 'Qknow/1.0 (RSS Reader)' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const xml = await res.text();

    const isAtom = xml.includes('<entry>') || xml.includes('<entry ');
    const blocks = isAtom
      ? xml.split(/<entry[\s>]/).slice(1)
      : xml.split(/<item[\s>]/).slice(1);

    const articles: DiscoverArticle[] = [];

    for (const block of blocks.slice(0, 12)) {
      const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const linkMatch = isAtom
        ? block.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i)
        : block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
      const descMatch =
        block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) ||
        block.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i) ||
        block.match(/<content[^>]*>([\s\S]*?)<\/content>/i);
      const pubMatch =
        block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) ||
        block.match(/<published[^>]*>([\s\S]*?)<\/published>/i) ||
        block.match(/<updated[^>]*>([\s\S]*?)<\/updated>/i);

      const title = titleMatch ? cleanXmlText(titleMatch[1]) : '';
      const url = linkMatch ? cleanXmlText(linkMatch[1]) : '';
      const content = descMatch ? cleanXmlText(descMatch[1]).slice(0, 320) : '';
      const thumbnail = extractImageFromEntry(block);
      const publishedAt = pubMatch ? cleanXmlText(pubMatch[1]) : undefined;

      if (title && url && thumbnail) {
        articles.push({
          title,
          content: content || `Read the latest coverage from ${sourceName}.`,
          url,
          thumbnail,
          source: sourceName,
          publishedAt,
        });
      }
    }

    return articles;
  } catch {
    return [];
  }
};

const fetchLiveRssForTopic = async (topic: Topic): Promise<DiscoverArticle[]> => {
  const cached = rssCache.get(topic);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS && cached.items.length > 0) {
    return cached.items;
  }

  const feeds = websitesForTopic[topic]?.rss || websitesForTopic.tech.rss;
  const settled = await Promise.all(
    feeds.map((f) => parseRssFeed(f.url, f.name)),
  );

  // Interleave articles from different publications for editorial variety
  const interleaved: DiscoverArticle[] = [];
  const maxLen = Math.max(...settled.map((list) => list.length), 0);
  for (let i = 0; i < maxLen; i++) {
    for (const list of settled) {
      if (list[i]) interleaved.push(list[i]);
    }
  }

  const seen = new Set<string>();
  const unique = interleaved.filter((a) => {
    const key = a.url.toLowerCase().trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (unique.length > 0) {
    rssCache.set(topic, { ts: Date.now(), items: unique });
  }

  return unique;
};

export const GET = async (req: Request) => {
  try {
    const params = new URL(req.url).searchParams;

    const mode: 'normal' | 'preview' =
      (params.get('mode') as 'normal' | 'preview') || 'normal';
    const topicParam = (params.get('topic') as Topic) || 'tech';
    const topic: Topic = topicParam in websitesForTopic ? topicParam : 'tech';
    const selectedTopic = websitesForTopic[topic];

    const hasSearxng = Boolean((await getSearxngURL())?.trim());
    let data: DiscoverArticle[] = [];

    if (hasSearxng) {
      try {
        if (mode === 'normal') {
          const seenUrls = new Set();
          data = (
            await Promise.all(
              selectedTopic.links.flatMap((link) =>
                selectedTopic.query.map(async (query) => {
                  return (
                    await searchSearxng(`site:${link} ${query}`, {
                      engines: ['bing news'],
                      pageno: 1,
                      language: 'en',
                    })
                  ).results;
                }),
              ),
            )
          )
            .flat()
            .filter((item: any) => {
              const url = item.url?.toLowerCase().trim();
              if (!url || !item.thumbnail || seenUrls.has(url)) return false;
              seenUrls.add(url);
              return true;
            })
            .map((item: any) => ({
              title: item.title,
              content: item.content || '',
              url: item.url,
              thumbnail: item.thumbnail,
            }))
            .sort(() => Math.random() - 0.5);
        } else {
          const results = (
            await searchSearxng(
              `site:${selectedTopic.links[Math.floor(Math.random() * selectedTopic.links.length)]} ${selectedTopic.query[Math.floor(Math.random() * selectedTopic.query.length)]}`,
              {
                engines: ['bing news'],
                pageno: 1,
                language: 'en',
              },
            )
          ).results;
          data = results
            .filter((r: any) => r.thumbnail)
            .map((r: any) => ({
              title: r.title,
              content: r.content || '',
              url: r.url,
              thumbnail: r.thumbnail!,
            }));
        }
      } catch {
        data = [];
      }
    }

    if (data.length === 0) {
      const rssArticles = await fetchLiveRssForTopic(topic);
      data = mode === 'preview' ? rssArticles.slice(0, 8) : rssArticles;
    }

    return Response.json(
      {
        blogs: data,
      },
      {
        status: 200,
      },
    );
  } catch (err) {
    console.error(`An error occurred in discover route: ${err}`);
    return Response.json(
      {
        message: 'An error has occurred',
      },
      {
        status: 500,
      },
    );
  }
};
