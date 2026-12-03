import { publicDomain } from './searchNotes';
import { readPublicURL } from './publicWeb';
import { getSearxngURL } from './config/serverRegistry';

export interface SearxngSearchOptions {
  categories?: string[];
  engines?: string[];
  language?: string;
  pageno?: number;
  time_range?: 'day' | 'week' | 'month' | 'year';
}

export interface SearxngSearchResult {
  title: string;
  url: string;
  img_src?: string;
  thumbnail_src?: string;
  thumbnail?: string;
  content?: string;
  author?: string;
  iframe_src?: string;
  publishedDate?: string;
}

const UA = 'Mozilla/5.0 (compatible; Qknow/1.0; +https://qknow.ai)';

const stripHtml = (html: string): string =>
  html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const unwrapBingUrl = (rawLink: string): string => {
  try {
    const u = new URL(rawLink.replace(/&amp;/g, '&'));
    const target = u.searchParams.get('url');
    if (target && /^https?:\/\//i.test(target)) return target;
  } catch {
    // fall through
  }
  return rawLink.replace(/&amp;/g, '&');
};

export const searchBingNews = async (
  query: string,
  limit = 6,
): Promise<SearxngSearchResult[]> => {
  try {
    const cleanQuery = query.trim();
    const url = `https://www.bing.com/news/search?q=${encodeURIComponent(
      cleanQuery,
    )}&format=rss`;
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.split('<item>').slice(1, limit + 3);
    const results: SearxngSearchResult[] = [];

    for (const item of items) {
      const titleM = item.match(/<title>([\s\S]*?)<\/title>/i);
      const linkM = item.match(/<link>([\s\S]*?)<\/link>/i);
      const descM = item.match(/<description>([\s\S]*?)<\/description>/i);
      const pubM = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
      const imgM = item.match(/<News:Image>([\s\S]*?)<\/News:Image>/i);
      const srcM = item.match(/<News:Source>([\s\S]*?)<\/News:Source>/i);

      const title = titleM ? stripHtml(titleM[1]) : '';
      const rawUrl = linkM ? linkM[1].trim() : '';
      const finalUrl = unwrapBingUrl(rawUrl);
      const desc = descM ? stripHtml(descM[1]) : '';
      const sourceName = srcM ? stripHtml(srcM[1]) : '';
      const pubDate = pubM ? stripHtml(pubM[1]) : undefined;
      const thumb = imgM ? imgM[1].trim().replace(/&amp;/g, '&') : undefined;

      if (title && finalUrl) {
        results.push({
          title: sourceName ? `${title} — ${sourceName}` : title,
          url: finalUrl,
          content: desc || title,
          publishedDate: pubDate,
          thumbnail: thumb,
          img_src: thumb,
          author: sourceName || undefined,
        });
      }
      if (results.length >= limit) break;
    }
    return results;
  } catch {
    return [];
  }
};

export const searchGoogleNews = async (
  query: string,
  limit = 5,
): Promise<SearxngSearchResult[]> => {
  try {
    const cleanQuery = query.trim();
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
      cleanQuery,
    )}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.split('<item>').slice(1, limit + 2);
    const results: SearxngSearchResult[] = [];

    for (const item of items) {
      const titleM = item.match(/<title>([\s\S]*?)<\/title>/i);
      const linkM = item.match(/<link>([\s\S]*?)<\/link>/i);
      const descM = item.match(/<description>([\s\S]*?)<\/description>/i);
      const pubM = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
      const srcM = item.match(/<source[^>]*>([\s\S]*?)<\/source>/i);

      const title = titleM ? stripHtml(titleM[1]) : '';
      const finalUrl = linkM ? linkM[1].trim() : '';
      const desc = descM ? stripHtml(descM[1]) : title;
      const sourceName = srcM ? stripHtml(srcM[1]) : '';

      if (title && finalUrl) {
        results.push({
          title,
          url: finalUrl,
          content: desc || `${title} (${sourceName || 'Live News'})`,
          publishedDate: pubM ? stripHtml(pubM[1]) : undefined,
          author: sourceName || undefined,
        });
      }
      if (results.length >= limit) break;
    }
    return results;
  } catch {
    return [];
  }
};

export const searchCrossref = async (
  query: string,
  limit = 5,
): Promise<SearxngSearchResult[]> => {
  try {
    const cleanQuery = query.replace(/^site:\S+\s+/i, '').trim();
    const url = `https://api.crossref.org/works?query=${encodeURIComponent(
      cleanQuery,
    )}&rows=${limit}&sort=relevance`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Qknow/1.0 (https://www.everestqai.com)' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const items: any[] = data?.message?.items || [];
    return items
      .filter((w) => w.title?.[0] && (w.URL || w.DOI))
      .map((w) => {
        const title = stripHtml(w.title[0]);
        const journal =
          w['container-title']?.[0] || w.publisher || 'the Crossref index';
        const year =
          w.published?.['date-parts']?.[0]?.[0] ||
          w.created?.['date-parts']?.[0]?.[0] ||
          '';
        const authors = (w.author || [])
          .slice(0, 3)
          .map((a: any) => [a.given, a.family].filter(Boolean).join(' '))
          .filter(Boolean)
          .join(', ');
        const abstractText = w.abstract ? stripHtml(w.abstract) : '';
        const summary =
          abstractText ||
          `Research record "${title}" listed in ${journal}${year ? ` (${year})` : ''}${authors ? ` by ${authors}` : ''}. Cited by ${w['is-referenced-by-count'] ?? 0} works.`;
        return {
          title: `${title}${year ? ` (${year})` : ''}`,
          url: w.URL || `https://doi.org/${w.DOI}`,
          content: summary.slice(0, 700),
          author: authors || journal,
          publishedDate:
            w.published?.['date-parts']?.[0]?.length === 3
              ? w.published['date-parts'][0]
                  .map((n: number, i: number) =>
                    i ? String(n).padStart(2, '0') : String(n),
                  )
                  .join('-')
              : w.published?.['date-parts']?.[0]?.[0]
                ? String(w.published['date-parts'][0][0])
                : undefined,
        };
      });
  } catch {
    return [];
  }
};

const searchWikipedia = async (
  query: string,
): Promise<SearxngSearchResult[]> => {
  try {
    const cleanQuery = query.replace(/^site:\S+\s+/i, '').trim();
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      cleanQuery,
    )}&srlimit=5&format=json&utf8=1`;
    const res = await fetch(searchUrl, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const items: any[] = data?.query?.search || [];
    if (items.length === 0) return [];

    const pageIds = items.map((i) => i.pageid).join('|');
    const extractUrl = `https://en.wikipedia.org/w/api.php?action=query&pageids=${pageIds}&prop=extracts|info|pageimages&exintro=1&explaintext=1&exsentences=5&inprop=url&pithumbsize=700&format=json`;
    const extRes = await fetch(extractUrl, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(6500),
    });
    const extData = extRes.ok ? await extRes.json() : null;
    const pages = extData?.query?.pages || {};

    return items.map((item) => {
      const page = pages[item.pageid] || {};
      const extract = page.extract || stripHtml(item.snippet || '');
      return {
        title: `${item.title} — Wikipedia`,
        url:
          page.fullurl ||
          `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
        content: extract,
        thumbnail: page.thumbnail?.source,
        img_src: page.thumbnail?.source,
      };
    });
  } catch {
    return [];
  }
};

const searchHackerNews = async (
  query: string,
): Promise<SearxngSearchResult[]> => {
  try {
    const cleanQuery = query.replace(/^site:\S+\s+/i, '').trim();
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
      cleanQuery,
    )}&tags=story&hitsPerPage=6`;
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.hits || [])
      .filter((h: any) => h.title && (h.url || h.objectID))
      .map((h: any) => ({
        title: h.title,
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        content:
          stripHtml(h.story_text || '') ||
          `Community discussion on Hacker News (${h.points ?? 0} points, ${h.num_comments ?? 0} comments) analyzing "${h.title}" shared by ${h.author || 'contributor'}.`,
        author: h.author,
        publishedDate: h.url ? undefined : h.created_at,
      }));
  } catch {
    return [];
  }
};

const searchArxiv = async (query: string): Promise<SearxngSearchResult[]> => {
  try {
    const cleanQuery = query.replace(/^site:\S+\s+/i, '').trim();
    const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
      cleanQuery,
    )}&start=0&max_results=5`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Qknow/1.0' },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const entries = xml.split('<entry>').slice(1);
    return entries
      .map((entry) => {
        const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
        const summaryMatch = entry.match(/<summary>([\s\S]*?)<\/summary>/);
        const idMatch = entry.match(/<id>([\s\S]*?)<\/id>/);
        const authorMatch = entry.match(/<name>([\s\S]*?)<\/name>/);
        const title = titleMatch ? stripHtml(titleMatch[1]) : '';
        const content = summaryMatch ? stripHtml(summaryMatch[1]) : '';
        const link = idMatch
          ? idMatch[1]
              .trim()
              .replace(/^http:\/\/arxiv\.org\//, 'https://arxiv.org/')
          : '';
        const published = entry.match(/<published>([^<]+)<\/published>/)?.[1];
        return {
          title,
          url: link,
          publishedDate: published,
          content,
          author: authorMatch ? stripHtml(authorMatch[1]) : undefined,
        };
      })
      .filter((r) => r.title && r.url);
  } catch {
    return [];
  }
};

export const searchWikimediaImages = async (
  query: string,
): Promise<SearxngSearchResult[]> => {
  try {
    const cleanQuery = query.replace(/^site:\S+\s+/i, '').trim();
    const results: SearxngSearchResult[] = [];

    const [wikiRes, commonsRes] = await Promise.allSettled([
      fetch(
        `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
          cleanQuery,
        )}&gsrlimit=8&prop=pageimages|info&pithumbsize=900&inprop=url&format=json`,
        {
          headers: { 'User-Agent': UA },
          signal: AbortSignal.timeout(6500),
        },
      ),
      fetch(
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
          cleanQuery,
        )}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|mime&iiurlwidth=900&format=json`,
        {
          headers: { 'User-Agent': UA },
          signal: AbortSignal.timeout(6500),
        },
      ),
    ]);

    if (wikiRes.status === 'fulfilled' && wikiRes.value.ok) {
      const data = await wikiRes.value.json();
      const pages = Object.values(data?.query?.pages || {}) as any[];
      for (const p of pages) {
        if (p?.thumbnail?.source && !p.thumbnail.source.endsWith('.svg')) {
          results.push({
            title: p.title || cleanQuery,
            url:
              p.fullurl ||
              `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title)}`,
            img_src: p.thumbnail.source,
            thumbnail_src: p.thumbnail.source,
          });
        }
      }
    }

    if (commonsRes.status === 'fulfilled' && commonsRes.value.ok) {
      const data = await commonsRes.value.json();
      const pages = Object.values(data?.query?.pages || {}) as any[];
      for (const p of pages) {
        const info = p?.imageinfo?.[0];
        const mime: string = info?.mime || '';
        const src = info?.thumburl || info?.url;
        if (
          src &&
          (mime.includes('jpeg') ||
            mime.includes('jpg') ||
            mime.includes('png') ||
            mime.includes('webp'))
        ) {
          results.push({
            title: (p.title || cleanQuery)
              .replace(/^File:/, '')
              .replace(/\.\w+$/, ''),
            url: info.descriptionurl || src,
            img_src: src,
            thumbnail_src: src,
          });
        }
      }
    }

    const seen = new Set<string>();
    return results.filter((r) => {
      if (!r.img_src || seen.has(r.img_src)) return false;
      seen.add(r.img_src);
      return true;
    });
  } catch {
    return [];
  }
};

const searchVideosFallback = async (
  query: string,
): Promise<SearxngSearchResult[]> => {
  try {
    const cleanQuery = query.trim();
    const res = await fetch(
      `https://pipedapi.kavin.rocks/search?q=${encodeURIComponent(cleanQuery)}&filter=videos`,
      {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(1500),
      },
    );
    if (res.ok) {
      const data = await res.json();
      const items = (data?.items || []).slice(0, 6);
      return items
        .map((v: any) => {
          const idMatch = (v.url || '').match(/v=([a-zA-Z0-9_-]{11})/);
          const videoId = idMatch?.[1];
          if (!videoId) return null;
          return {
            title: v.title || cleanQuery,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            thumbnail:
              v.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            iframe_src: `https://www.youtube.com/embed/${videoId}`,
          };
        })
        .filter(Boolean) as SearxngSearchResult[];
    }
  } catch {
    // ignore
  }
  return [];
};

const interleaveDedup = (
  lists: SearxngSearchResult[][],
  limit = 12,
): SearxngSearchResult[] => {
  const combined: SearxngSearchResult[] = [];
  const maxLen = Math.max(...lists.map((l) => l.length), 0);
  for (let i = 0; i < maxLen; i++) {
    for (const list of lists) {
      if (list[i]) combined.push(list[i]);
    }
  }
  const seen = new Set<string>();
  return combined
    .filter((item) => {
      const key = item.url?.toLowerCase().trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
};

// A publisher's public index can find primary material absent from a news index.
async function searchPublisher(
  domain: string,
  words: string,
): Promise<SearxngSearchResult[]> {
  const host = publicDomain(domain);
  if (!host) return [];
  const query = words
    .replace(
      /^(?:what (?:is|are)|how (?:does|do)|tell me about|explain)\s+/i,
      '',
    )
    .replace(/[?.!]+$/, '')
    .trim();
  if (host === 'wikipedia.org' || host === 'en.wikipedia.org')
    return searchWikipedia(query);
  const mdn = host === 'developer.mozilla.org';
  const url = new URL(
    mdn
      ? 'https://developer.mozilla.org/api/v1/search'
      : 'https://' + host + '/wp-json/wp/v2/search',
  );
  url.searchParams.set(mdn ? 'q' : 'search', query);
  if (mdn) {
    url.searchParams.set('size', '7');
    url.searchParams.set('locale', 'en-US');
  } else {
    url.searchParams.set('per_page', '7');
    url.searchParams.set('_fields', 'title,url,subtype');
  }
  try {
    const res = await readPublicURL(url, 360000, 2, AbortSignal.timeout(4500));
    if (!res.ok || !res.headers.get('content-type')?.includes('json'))
      return [];
    const body = await res.json();
    const records: {
      title?: string;
      url?: string;
      mdn_url?: string;
      summary?: string;
      subtype?: string;
    }[] = mdn ? body.documents : body;
    if (!Array.isArray(records)) return [];
    return records.flatMap((r) => {
      const ref = mdn ? r.mdn_url : r.url;
      if (!r.title || !ref || r.subtype === 'hdsnav') return [];
      let link: URL;
      try {
        link = new URL(ref, url);
      } catch {
        return [];
      }
      if (
        link.protocol !== 'https:' ||
        (link.hostname !== host && !link.hostname.endsWith('.' + host))
      )
        return [];
      return [
        {
          title: stripHtml(r.title),
          url: link.href,
          content: stripHtml(r.summary || ''),
        },
      ];
    });
  } catch {
    return [];
  }
}

const fallbackSearch = async (
  query: string,
  opts?: SearxngSearchOptions,
): Promise<{ results: SearxngSearchResult[]; suggestions: string[] }> => {
  const engines = (opts?.engines || []).map((e) => e.toLowerCase());
  const categories = (opts?.categories || []).map((c) => c.toLowerCase());

  if (
    engines.some((e) => e.includes('image')) ||
    categories.includes('images')
  ) {
    const results = await searchWikimediaImages(query);
    return { results, suggestions: [] };
  }

  if (
    engines.some((e) => e.includes('youtube')) ||
    categories.includes('videos')
  ) {
    const results = await searchVideosFallback(query);
    return { results, suggestions: [] };
  }

  if (categories.includes('news')) {
    const [bing, gnews] = await Promise.all([
      searchBingNews(query, 6),
      searchGoogleNews(
        opts?.time_range
          ? query +
              ' when:' +
              { day: '1d', week: '7d', month: '30d', year: '365d' }[
                opts.time_range
              ]
          : query,
        5,
      ),
    ]);
    return { results: interleaveDedup([bing, gnews], 10), suggestions: [] };
  }

  if (
    engines.some(
      (e) =>
        e.includes('arxiv') || e.includes('scholar') || e.includes('pubmed'),
    ) ||
    categories.includes('science')
  ) {
    const [crossref, arxiv] = await Promise.all([
      searchCrossref(query, 5),
      searchArxiv(query),
    ]);
    return {
      results: interleaveDedup([arxiv, crossref], 10),
      suggestions: [],
    };
  }

  if (engines.some((e) => e.includes('reddit') || e.includes('discussion'))) {
    return {
      results: await searchHackerNews(query),
      suggestions: [],
    };
  }

  const site = query.match(/^site:(\S+)\s+(.+)$/i);
  if (site && publicDomain(site[1])) {
    const [publisher, news] = await Promise.all([
      searchPublisher(site[1], site[2]),
      searchBingNews(query),
    ]);
    return { results: interleaveDedup([publisher, news], 12), suggestions: [] };
  }

  // General live web search: Real-time Bing News + Wikipedia + Crossref/arXiv (for research) + Hacker News
  const isResearchTopic =
    /research|paper|quantum|algorithm|neural|physics|biology|chemistry|ai|llm|machine learning|science|medical|clinical|battery|patent/i.test(
      query,
    );

  const [bing, wiki, hn, academic] = await Promise.all([
    searchBingNews(query, 5),
    searchWikipedia(query),
    searchHackerNews(query),
    isResearchTopic
      ? Promise.all([searchArxiv(query), searchCrossref(query, 3)]).then(
          ([a, c]) => (a.length > 0 ? a : c),
        )
      : Promise.resolve([]),
  ]);

  return {
    results: interleaveDedup([bing, wiki, academic, hn], 12),
    suggestions: [],
  };
};

export const searchSearxng = async (
  query: string,
  opts?: SearxngSearchOptions,
) => {
  const searxngURL = (await getSearxngURL())?.trim();

  if (!searxngURL) {
    return fallbackSearch(query, opts);
  }

  try {
    const url = new URL(`${searxngURL.replace(/\/$/, '')}/search?format=json`);
    url.searchParams.append('q', query);

    if (opts) {
      Object.keys(opts).forEach((key) => {
        const value = opts[key as keyof SearxngSearchOptions];
        if (value === undefined) return;
        if (Array.isArray(value)) {
          url.searchParams.append(key, value.join(','));
          return;
        }
        url.searchParams.append(key, String(value));
      });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const res =
        searxngURL === process.env.SEARXNG_API_URL
          ? await fetch(url, { signal: controller.signal, redirect: 'error' })
          : await readPublicURL(url);

      if (!res.ok) {
        throw new Error(`SearXNG error: ${res.statusText}`);
      }

      const data = await res.json();

      const results: SearxngSearchResult[] = data.results || [];
      const suggestions: string[] = data.suggestions || [];

      if (results.length === 0) {
        return fallbackSearch(query, opts);
      }

      return { results, suggestions };
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (err: any) {
    console.warn(
      `SearXNG unavailable (${err?.message || err}), using built-in live search fallback.`,
    );
    return fallbackSearch(query, opts);
  }
};
