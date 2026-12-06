import { z } from 'zod';
import {
  searchBingNews,
  searchBingWeb,
  searchGoogleNews,
} from '@/lib/searxng';
import { classifySourceTrust } from '@/lib/trustScore';

export const runtime = 'nodejs';
export const maxDuration = 20;

const UA = 'EverestQ-Qknows/1.0 (+https://qknow.everestqai.com; support@everestqai.com)';

const querySchema = z.object({
  type: z.enum([
    'news',
    'books',
    'shopping',
    'forums',
    'map',
    'web',
    'short-videos',
    'knowledge',
  ]),
  q: z.string().trim().min(1).max(220),
});

async function fetchJsonSafe(url: string, timeout = 6500): Promise<any | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(timeout),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const parsed = querySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { message: 'Invalid vertical search request.' },
      { status: 400 },
    );
  }
  const { type, q } = parsed.data;

  if (type === 'knowledge') {
    // Live Google-style Knowledge Panel from Wikipedia REST + Wikidata + DuckDuckGo Instant
    const clean = q
      .replace(
        /^(?:who is|what is|tell me about|explain|about|biography of|overview of)\s+/i,
        '',
      )
      .replace(/[?!.]+$/, '')
      .trim();

    const [wikiSearch, ddg, wdSearch] = await Promise.all([
      fetchJsonSafe(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(clean)}&srlimit=3&format=json`,
      ),
      fetchJsonSafe(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(clean)}&format=json&no_html=1&skip_disambig=1`,
        4500,
      ),
      fetchJsonSafe(
        `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(clean)}&language=en&limit=2&format=json`,
        4500,
      ),
    ]);

    const topTitle: string | undefined = wikiSearch?.query?.search?.[0]?.title;
    const summary = topTitle
      ? await fetchJsonSafe(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle.replace(/ /g, '_'))}`,
          5000,
        )
      : null;

    if (!summary?.title && !ddg?.AbstractText) {
      return Response.json(
        { type, entity: null },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    }

    const facts: { label: string; value: string }[] = [];
    const wdEntity = wdSearch?.search?.[0];
    if (wdEntity?.description) {
      facts.push({ label: 'Overview', value: wdEntity.description });
    }
    if (Array.isArray(ddg?.Infobox?.content)) {
      for (const row of ddg.Infobox.content.slice(0, 6)) {
        if (row?.label && typeof row?.value === 'string' && row.value.length <= 120) {
          facts.push({ label: String(row.label), value: row.value });
        }
      }
    }
    if (summary?.coordinates?.lat && summary?.coordinates?.lon) {
      facts.push({
        label: 'Coordinates',
        value: `${Number(summary.coordinates.lat).toFixed(4)}°, ${Number(summary.coordinates.lon).toFixed(4)}°`,
      });
    }

    const entity = {
      title: summary?.title || ddg?.Heading || clean,
      subtitle: summary?.description || wdEntity?.description || '',
      extract: summary?.extract || ddg?.AbstractText || '',
      image:
        summary?.thumbnail?.source ||
        summary?.originalimage?.source ||
        (typeof ddg?.Image === 'string' && ddg.Image
          ? ddg.Image.startsWith('http')
            ? ddg.Image
            : 'https://duckduckgo.com' + ddg.Image
          : ''),
      wikiUrl:
        summary?.content_urls?.desktop?.page || ddg?.AbstractURL || '',
      wikidataUrl: wdEntity?.concepturi || '',
      facts: facts.slice(0, 6),
    };

    return Response.json(
      { type, entity },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (type === 'web') {
    const results = await searchBingWeb(q, 25);
    const items = results.map((r) => {
      const trust = classifySourceTrust(r.url);
      return {
        title: r.title,
        url: r.url,
        snippet: r.content || '',
        date: r.publishedDate || '',
        domain: trust.domain,
        trust,
      };
    });
    return Response.json(
      { type, items },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (type === 'short-videos') {
    const [bingShorts, piped] = await Promise.all([
      searchBingWeb(`${q} shorts OR reels OR tiktok site:youtube.com/shorts`, 10),
      fetchJsonSafe(
        `https://pipedapi.kavin.rocks/search?q=${encodeURIComponent(q + ' shorts')}&filter=videos`,
        3000,
      ),
    ]);

    const items: {
      title: string;
      url: string;
      thumbnail: string;
      iframe_src: string;
      channel: string;
    }[] = [];

    if (Array.isArray(piped?.items)) {
      for (const v of piped.items.slice(0, 10)) {
        const idMatch = String(v.url || '').match(/v=([a-zA-Z0-9_-]{11})/);
        const videoId = idMatch?.[1];
        if (!videoId) continue;
        items.push({
          title: v.title || q,
          url: `https://www.youtube.com/shorts/${videoId}`,
          thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          iframe_src: `https://www.youtube.com/embed/${videoId}`,
          channel: v.uploaderName || 'YouTube Shorts',
        });
      }
    }

    for (const r of bingShorts) {
      const idMatch = r.url.match(/(?:shorts\/|v=)([a-zA-Z0-9_-]{11})/);
      const videoId = idMatch?.[1];
      if (!videoId) continue;
      if (items.some((x) => x.url.includes(videoId))) continue;
      items.push({
        title: r.title,
        url: `https://www.youtube.com/shorts/${videoId}`,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        iframe_src: `https://www.youtube.com/embed/${videoId}`,
        channel: 'YouTube Shorts',
      });
    }

    return Response.json(
      { type, items: items.slice(0, 12) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (type === 'news') {
    const [bing, gnews] = await Promise.all([
      searchBingNews(q, 14),
      searchGoogleNews(q, 14),
    ]);
    const seen = new Set<string>();
    const items = [...bing, ...gnews]
      .filter((r) => {
        const key = (r.url || '').toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 24)
      .map((r) => {
        const trust = classifySourceTrust(r.url);
        return {
          title: r.title,
          url: r.url,
          snippet: r.content || '',
          date: r.publishedDate || '',
          image: r.thumbnail || r.img_src || '',
          publisher: r.author || trust.domain,
          trust,
        };
      });
    return Response.json(
      { type, items },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (type === 'books') {
    const [apple, guten] = await Promise.all([
      fetchJsonSafe(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=ebook&limit=12`,
      ),
      fetchJsonSafe(
        `https://gutendex.com/books/?search=${encodeURIComponent(q)}`,
      ),
    ]);

    const appleItems = Array.isArray(apple?.results)
      ? apple.results.map((b: any) => ({
          title: b.trackName || b.collectionName || 'Book',
          authors: b.artistName || '',
          url: b.trackViewUrl || 'https://books.apple.com/',
          image: (b.artworkUrl100 || '').replace('100x100', '400x400'),
          price: b.formattedPrice || (b.price === 0 ? 'Free' : ''),
          rating: b.averageUserRating
            ? `${Number(b.averageUserRating).toFixed(1)} (${b.userRatingCount || 0})`
            : '',
          published: typeof b.releaseDate === 'string' ? b.releaseDate.slice(0, 10) : '',
          snippet: String(b.description || '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 220),
          source: 'Apple Books',
        }))
      : [];

    const gutenItems = Array.isArray(guten?.results)
      ? guten.results.slice(0, 8).map((b: any) => ({
          title: b.title || 'Open Book',
          authors: (b.authors || []).map((a: any) => a.name).join(', '),
          url:
            b.formats?.['text/html'] ||
            `https://www.gutenberg.org/ebooks/${b.id}`,
          image: b.formats?.['image/jpeg'] || '',
          price: 'Free (Public Domain)',
          rating: b.download_count
            ? `${Number(b.download_count).toLocaleString()} downloads`
            : '',
          published: b.authors?.[0]?.birth_year ? String(b.authors[0].birth_year) : '',
          snippet: (b.subjects || []).slice(0, 3).join(' · '),
          source: 'Project Gutenberg',
        }))
      : [];

    const seen = new Set<string>();
    const items = [...appleItems, ...gutenItems].filter((b) => {
      const k = b.title.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    return Response.json(
      { type, items: items.slice(0, 18) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (type === 'shopping') {
    const [offers, recalls] = await Promise.all([
      searchBingWeb(`${q} buy price review specs`, 12),
      fetchJsonSafe(
        `https://www.saferproducts.gov/RestWebServices/Recall?format=json&ProductName=${encodeURIComponent(
          q.split(/\s+/).slice(0, 3).join(' '),
        )}`,
        5000,
      ),
    ]);

    const items = offers.map((r) => {
      const trust = classifySourceTrust(r.url);
      const priceMatch = `${r.title} ${r.content || ''}`.match(
        /(?:[$€£¥₹]\s?\d[\d,]*(?:\.\d{2})?)/,
      );
      return {
        title: r.title,
        url: r.url,
        snippet: r.content || '',
        price: priceMatch?.[0] || '',
        merchant: trust.domain,
        trust,
      };
    });

    const recallItems = Array.isArray(recalls)
      ? recalls.slice(0, 4).map((rc: any) => ({
          title: rc.Title || rc.Products?.[0]?.Name || 'CPSC Safety Recall',
          date: typeof rc.RecallDate === 'string' ? rc.RecallDate.slice(0, 10) : '',
          url: rc.URL || 'https://www.cpsc.gov/Recalls',
          hazard: rc.Hazards?.[0]?.Name || '',
        }))
      : [];

    return Response.json(
      { type, items, recalls: recallItems },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (type === 'forums') {
    const [hn, se] = await Promise.all([
      fetchJsonSafe(
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=10`,
      ),
      fetchJsonSafe(
        `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(q)}&site=stackoverflow&pagesize=8`,
      ),
    ]);

    const hnItems = Array.isArray(hn?.hits)
      ? hn.hits
          .filter((h: any) => h.title)
          .map((h: any) => ({
            title: h.title,
            url: `https://news.ycombinator.com/item?id=${h.objectID}`,
            externalUrl: h.url || '',
            community: 'Hacker News',
            points: h.points ?? 0,
            comments: h.num_comments ?? 0,
            author: h.author || '',
            date: typeof h.created_at === 'string' ? h.created_at.slice(0, 10) : '',
          }))
      : [];

    const seItems = Array.isArray(se?.items)
      ? se.items.map((s: any) => ({
          title: String(s.title || '').replace(/&#39;/g, "'").replace(/&quot;/g, '"'),
          url: s.link || 'https://stackoverflow.com/',
          externalUrl: '',
          community: 'Stack Overflow',
          points: s.score ?? 0,
          comments: s.answer_count ?? 0,
          author: s.owner?.display_name || '',
          date: s.creation_date
            ? new Date(s.creation_date * 1000).toISOString().slice(0, 10)
            : '',
        }))
      : [];

    return Response.json(
      { type, items: [...hnItems, ...seItems].slice(0, 16) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  // type === 'map'
  const [om, photon] = await Promise.all([
    fetchJsonSafe(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`,
    ),
    fetchJsonSafe(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6`,
    ),
  ]);

  const places: {
    name: string;
    detail: string;
    lat: number;
    lon: number;
    country?: string;
    population?: number;
    elevation?: number;
    timezone?: string;
    osmUrl: string;
  }[] = [];

  if (Array.isArray(om?.results)) {
    for (const r of om.results) {
      if (typeof r.latitude !== 'number' || typeof r.longitude !== 'number') continue;
      places.push({
        name: r.name,
        detail: [r.admin1, r.country].filter(Boolean).join(', '),
        lat: r.latitude,
        lon: r.longitude,
        country: r.country,
        population: r.population,
        elevation: r.elevation,
        timezone: r.timezone,
        osmUrl: `https://www.openstreetmap.org/?mlat=${r.latitude}&mlon=${r.longitude}#map=12/${r.latitude}/${r.longitude}`,
      });
    }
  }

  if (Array.isArray(photon?.features)) {
    for (const f of photon.features) {
      const coords = f.geometry?.coordinates;
      const p = f.properties || {};
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const [lon, lat] = coords;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const dup = places.some(
        (existing) =>
          Math.abs(existing.lat - lat) < 0.03 && Math.abs(existing.lon - lon) < 0.03,
      );
      if (dup) continue;
      places.push({
        name: p.name || q,
        detail: [p.city, p.state, p.country].filter(Boolean).join(', '),
        lat,
        lon,
        country: p.country,
        osmUrl: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=13/${lat}/${lon}`,
      });
    }
  }

  return Response.json(
    { type, query: q, places: places.slice(0, 6) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
