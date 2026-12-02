import { sources, citySource, type Source } from './catalog';
import { publisherFeed, DAY, storyId } from './rss';
import {
  editions,
  topics,
  cleanKey,
  validDate,
  webURL,
  type Article,
  type Topic,
  type Edition,
  type Feed,
} from './model';
import { groupCoverage } from './coverage';
import { getSearxngURL } from '@/lib/config/serverRegistry';
import { searchSearxng } from '@/lib/searxng';

const sections: Partial<Record<Topic, string>> = {
  world: 'WORLD',
  tech: 'TECHNOLOGY',
  science: 'SCIENCE',
  finance: 'BUSINESS',
  sports: 'SPORTS',
  health: 'HEALTH',
  entertainment: 'ENTERTAINMENT',
};
const searches: Record<string, [string, string]> = {
  hi: ['जलवायु', 'कला संस्कृति'],
  fr: ['climat', 'arts culture'],
  de: ['Klima', 'Kunst Kultur'],
  'pt-419': ['clima', 'arte cultura'],
  ja: ['気候', '芸術 文化'],
  en: ['climate environment', 'arts culture'],
};
function google(edition: Edition, topic?: Topic, query = ''): Source {
  const [, hl, gl, lang] = editions[edition],
    section = topic && sections[topic];
  if (!query && (topic === 'climate' || topic === 'art'))
    query = (searches[lang] || searches.en)[topic === 'climate' ? 0 : 1];
  const u = new URL(
    query
      ? 'https://news.google.com/rss/search'
      : section
        ? 'https://news.google.com/rss/headlines/section/topic/' + section
        : 'https://news.google.com/rss',
  );
  if (query) u.searchParams.set('q', query + ' when:3d');
  u.searchParams.set('hl', hl);
  u.searchParams.set('gl', gl);
  u.searchParams.set('ceid', gl + ':' + lang);
  return {
    id: 'google-' + (topic || 'news'),
    url: u.href,
    name: 'Google News',
    topic: topic || 'general',
    hosts: ['news.google.com'],
  };
}
const term = (s: string | null, max: number) =>
  (s || '').trim().replace(/\s+/g, ' ').slice(0, max);
function plan(p: URLSearchParams) {
  const edition = Object.hasOwn(editions, p.get('edition') || '')
    ? (p.get('edition') as Edition)
    : 'IN';
  const topic = Object.hasOwn(topics, p.get('topic') || '')
    ? (p.get('topic') as Topic)
    : undefined;
  const view = p.get('view'),
    q = term(p.get('q'), 100),
    place = term(p.get('place'), 70),
    lang = editions[edition][3];
  const candidates = sources.filter((s) => !s.edition || s.edition === edition);
  let list: Source[] = [];
  if (view === 'fact-checks') {
    list = sources.filter((s) => s.topic === 'fact-checks');
  } else if (view === 'local') {
    if (place) {
      const city = citySource(place, edition);
      list = [google(edition, undefined, place), ...(city ? [city] : [])];
    }
  } else if (q) list = [google(edition, undefined, q)];
  else if (topic && topic !== 'general')
    list = [
      google(edition, topic),
      ...(lang === 'en'
        ? candidates.filter((s) => s.topic === topic).slice(0, 4)
        : []),
    ];
  else {
    list = [
      google(edition),
      ...candidates.filter(
        (s) => s.edition === edition && s.topic === 'general',
      ),
    ];
    if (lang === 'en') {
      list.push(...sources.filter((s) => ['bbc', 'aj'].includes(s.id)));
      const requested = new Set(
        p
          .getAll('beat')
          .filter((v) => Object.hasOwn(topics, v))
          .slice(0, 9),
      );
      for (const beat of requested) {
        const outlet = candidates.find((s) => s.topic === beat);
        if (outlet) list.push(outlet);
      }
    } else {
      for (const beat of [...new Set(p.getAll('beat'))]
        .filter((v) => Object.hasOwn(topics, v))
        .slice(0, 4))
        list.push(google(edition, beat as Topic));
    }
    const followed = [
      ...new Set(
        p
          .getAll('outlet')
          .map((n) => n.trim())
          .filter((n) => n.length > 0 && n.length <= 100),
      ),
    ].slice(0, 12);
    for (const outlet of followed) {
      const direct = candidates.find(
        (s) =>
          cleanKey(s.name) === cleanKey(outlet) &&
          (lang === 'en' || s.edition === edition),
      );
      if (direct) list.push(direct);
      else {
        const index = google(
          edition,
          undefined,
          'source:"' + outlet.replace(/["\\]/g, '') + '"',
        );
        list.push({ ...index, publisher: outlet });
      }
    }
  }
  return {
    list: [...new Map(list.map((s) => [s.url, s])).values()],
    edition,
    view,
    q,
    place,
    topic,
  };
}
export async function discover(p: URLSearchParams): Promise<Feed> {
  const { list, edition, view, q, place, topic } = plan(p);
  const stale: string[] = [],
    unavailable: string[] = [],
    all: Article[] = [];
  let usedSources = 0,
    lastCheck = 0;
  const result = await Promise.allSettled(list.map(publisherFeed));
  result.forEach((r, i) => {
    const s = list[i];
    if (r.status === 'rejected') {
      unavailable.push(s.name);
      return;
    }
    usedSources++;
    lastCheck = Math.max(lastCheck, r.value.time);
    if (r.value.stale) stale.push(s.name);
    for (const a of r.value.value) {
      if (s.publisher && cleanKey(s.publisher) !== cleanKey(a.source)) continue;
      if (topic === 'general' && a.topic !== topic) continue;
      if (
        !validDate(
          a.publishedAt || '',
          Date.now(),
          (view === 'fact-checks' ? 45 : 7) * DAY,
        )
      )
        continue;
      all.push({ ...a, checkedAt: new Date(r.value.time).toISOString() });
    }
  });
  // An installation's existing news search is a fallback when every RSS service fails.
  if (
    !usedSources &&
    list.length &&
    view !== 'fact-checks' &&
    (await getSearxngURL())
  ) {
    try {
      const query =
        q ||
        place ||
        (topic ? topics[topic] : 'Top news ' + editions[edition][0]);
      const { results } = await searchSearxng(query, {
        categories: ['news'],
        language: editions[edition][1],
        pageno: 1,
      });
      for (const item of results) {
        const url = webURL(item.url),
          publishedAt = validDate(item.publishedDate, Date.now(), 7 * DAY);
        if (!url || !publishedAt || !item.title) continue;
        const source = new URL(url);
        all.push({
          id: storyId(url),
          url,
          title: item.title.slice(0, 500),
          topic: topic || 'general',
          source: source.hostname,
          content: (item.content || '').slice(0, 360),
          publishedAt,
          thumbnail: webURL(item.thumbnail),
          via: 'search',
          feedUrl: '',
          sourceUrl: source.origin,
          related: [],
        });
      }
      if (all.length) {
        usedSources++;
        lastCheck = Date.now();
      }
    } catch {
      /* Preserve the feed availability report. */
    }
  }
  const blogs = groupCoverage(all).sort(
    (a, b) => Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!),
  );
  return {
    blogs: p.get('mode') === 'preview' ? blogs.slice(0, 8) : blogs,
    checkedAt: new Date(lastCheck || Date.now()).toISOString(),
    usedSources,
    stale: [...new Set(stale)],
    unavailable: [...new Set(unavailable)],
  };
}
