import type { Chunk, ResearchBlockSubStep } from '../../types';
import type { SearchFilters } from '../../searchNotes';
import type { SearxngSearchResult } from '../../searxng';
import type { SearchSources } from './types';

type Article = { title: string; body: string; publishedAt?: string };
export type ResearchServices = {
  search: (
    query: string,
    source: SearchSources,
  ) => Promise<SearxngSearchResult[]>;
  read: (url: string) => Promise<Article>;
  step: (value: ResearchBlockSubStep) => void;
  now?: () => Date;
};
const noise = new Set(
  'a an the in of on with for is are was were about from this that these those does what which when how have and or into compare explain research evidence official sources do to my question please latest recent news current today this week year month original data methodology who where why many much most were should does their between difference differences'.split(
    ' ',
  ),
);
function terms(text: string) {
  return [
    ...new Set(
      (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
        .filter((t) => t.length > 1 && !noise.has(t))
        .map((t) =>
          /^[a-z]{4,}s$/.test(t) && !/(?:ss|is|us)$/.test(t)
            ? t.slice(0, -1)
            : t,
        ),
    ),
  ];
}
function simple(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}
function cleanUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return null;
    url.hash = '';
    for (const key of [...url.searchParams.keys()])
      if (/^utm_|^(?:fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
    return url;
  } catch {
    return null;
  }
}
export function linkedPages(question: string) {
  return [
    ...new Set(
      (question.match(/https?:\/\/[^\s<>"\]]+/gi) || [])
        .map((raw) => {
          let href = raw.replace(/[.,;:!?]+$/, '');
          while (
            href.endsWith(')') &&
            href.split(')').length > href.split('(').length
          )
            href = href.slice(0, -1);
          return cleanUrl(href)?.href;
        })
        .filter((v): v is string => !!v),
    ),
  ].slice(0, 4);
}

export function linkedOnly(question: string) {
  return (
    linkedPages(question).length > 0 &&
    !/\b(other sources|broader web|across the web|independent sources|beyond these|search the web)\b/i.test(
      question,
    )
  );
}

export function startingQueries(question: string, deep: boolean) {
  const main = simple(question)
    .replace(
      /^(?:deep(?:ly)? research|research in depth|research|investigate)\s*[:–-]?\s+/i,
      '',
    )
    .slice(0, 240);
  if (!deep) return [main];
  const split = main.split(/\s*(?:\?\s+(?=\S)|;\s*|\n+)\s*/).filter(Boolean);
  const comparison =
    main.match(
      /^(?:compare\s+|(?:what (?:are|is) the differences? between)\s+)(.+?)\s+(?:and|vs\.?|versus|with)\s+(.+?)[?.!]?$/i,
    ) || main.match(/^(.+?)\s+(?:vs\.?|versus)\s+(.+?)[?.!]?$/i);
  const topic = terms(main).slice(0, 12).join(' ') || main;
  const angles = comparison
    ? [comparison[1], comparison[2]]
    : split.length > 1
      ? split
      : [topic + ' original data methodology'];
  return [...new Set([main, ...angles.map((s) => simple(s).slice(0, 200))])]
    .filter(Boolean)
    .slice(0, 3);
}

export function originalPassage(body: string, query: string) {
  const wanted = terms(query);
  const clean = simple(body);
  if (
    clean.length < 70 ||
    /^(?:access denied|verify (?:that )?you are human|checking your browser|enable javascript and cookies|just a moment\.\.\.)/i.test(
      clean,
    )
  )
    return '';
  const sentences =
    clean.match(/[^.!?。！？]+(?:[.!?。！？]+(?=\s|$)|$)/gu) || [];
  const paragraphs = body.split(/\n+/).map(simple);
  const candidates = [...sentences, ...paragraphs]
    .map(simple)
    .filter(
      (p) =>
        p.length >= 60 &&
        !/(?:\btoggle\b.{0,70}){2}|(?:jump to|skip to) (?:navigation|main content)|\bbibliographic and citation tools\b/i.test(
          p,
        ) &&
        !/^(?:accept cookies|sign in to continue|access denied|enable javascript|verify you are human)/i.test(
          p,
        ),
    );
  const windows = candidates.flatMap((p) =>
    p.length <= 650 ? [p] : (p.match(/.{1,500}(?:\s+|$)/gu) || []).map(simple),
  );
  const scored = windows
    .map((p, index) => {
      const words = new Set(terms(p));
      return { p, index, score: wanted.filter((w) => words.has(w)).length };
    })
    .filter((v) => v.p.length >= 60 && clean.includes(v.p));
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored[0]?.p || '';
}

export function publicationDate(value?: string): string | undefined {
  if (
    !value ||
    !/(?:19|20)\d{2}/.test(value) ||
    /^\d{4}(?:-\d{2})?$/.test(value.trim())
  )
    return;
  const time = Date.parse(value);
  if (Number.isFinite(time)) return new Date(time).toISOString();
}
type Result = SearxngSearchResult & { direct?: boolean };
export async function investigate(
  question: string,
  channels: SearchSources[],
  filters: SearchFilters,
  deep: boolean,
  io: ResearchServices,
  searchQuery?: string,
  sourceWeight?: (url: string) => number,
): Promise<Chunk[]> {
  const stamp = () => (io.now?.() || new Date()).toISOString();
  const start = stamp();
  const cutoff =
    filters.period === 'any'
      ? null
      : Date.parse(start) -
        { day: 1, week: 7, month: 30, year: 365 }[filters.period] * 86400000;
  const inPeriod = (date?: string) =>
    !!date &&
    Date.parse(date) >= (cutoff ?? 0) &&
    Date.parse(date) <= Date.parse(start);
  const isAllowed = (host: string) =>
    !filters.domains.length ||
    filters.domains.some(
      (domain) => host === domain || host.endsWith('.' + domain),
    );
  const pool = new Map<string, Result>();
  function collect(items: Result[]) {
    for (const item of items) {
      const url = cleanUrl(item.url);
      if (!url || !isAllowed(url.hostname)) continue;
      const prior = pool.get(url.href);
      if (!prior) pool.set(url.href, { ...item, url: url.href });
      else {
        if (!prior.publishedDate && item.publishedDate)
          prior.publishedDate = item.publishedDate;
        if ((item.content?.length || 0) > (prior.content?.length || 0))
          prior.content = item.content;
      }
    }
  }
  const urls = linkedPages(question);
  collect(
    urls.map((url) => ({ title: new URL(url).hostname, url, direct: true })),
  );
  const core = terms(question.replace(/https?:\/\/\S+/g, '')).slice(0, 18);
  const comparison =
    /(?:\bcompare\b|\bversus\b|\bvs\.?\s|differences? between)/i.test(question);
  const qualifier =
    searchQuery && comparison
      ? terms(
          question.match(/\b(?:for|in|during|among)\s+([^?.;!]+)/i)?.[1] || '',
        )
      : [];
  const context = qualifier.filter(
    (w) =>
      ![
        'generation',
        'use',
        'case',
        'application',
        'analysis',
        'evaluation',
        'performance',
        'study',
        'system',
        'people',
      ].includes(w),
  );
  const anchors = context.length ? context : qualifier;
  const ranked = () => {
    const score = (r: Result) => {
      const words = new Set(
        terms(r.title + ' ' + (r.content || '').slice(0, 600)),
      );
      return (
        (r.direct ? 100 : 0) +
        (sourceWeight?.(r.url) || 0) +
        core.filter((w) => words.has(w)).length * 2 +
        (cutoff !== null && inPeriod(publicationDate(r.publishedDate)) ? 4 : 0)
      );
    };
    const eligible = [...pool.values()].filter((r) => {
      if (r.direct || !core.length) return true;
      const words = new Set(
        terms(r.title + ' ' + (r.content || '').slice(0, 1300)),
      );
      const overlap = core.filter((w) => words.has(w)).length;
      if (searchQuery && comparison) {
        if (
          anchors.length &&
          !anchors.some(
            (w) =>
              words.has(w) ||
              (w === 'electricity' &&
                [
                  'electric',
                  'electrical',
                  'grid',
                  'twh',
                  'kwh',
                  'megawatt',
                  'gigawatt',
                ].some((term) => words.has(term))),
          )
        )
          return false;
        return overlap >= Math.min(3, Math.ceil(core.length / 2));
      }
      return overlap >= (core.length >= 6 ? 2 : 1);
    });
    const ordered = eligible.sort((a, b) => score(b) - score(a));
    const hosts = new Set<string>();
    const first: Result[] = [],
      extra: Result[] = [];
    for (const item of ordered) {
      const host = new URL(item.url).hostname.replace(/^www\./, '');
      (item.direct || !hosts.has(host) ? first : extra).push(item);
      hosts.add(host);
    }
    return [...first, ...extra];
  };
  const searched = new Set<string>();
  const searchBatch = async (queries: string[]) => {
    const requests = queries
      .flatMap((q, i) =>
        filters.domains.length
          ? (i === 0
              ? filters.domains
              : [filters.domains[(i - 1) % filters.domains.length]]
            ).map((domain) => 'site:' + domain + ' ' + q)
          : [q],
      )
      .filter((q) => !searched.has(q));
    if (!requests.length || !channels.length) return;
    requests.forEach((q) => searched.add(q));
    io.step({
      id: crypto.randomUUID(),
      type: 'searching',
      searching: requests,
    });
    const lists = await Promise.all(
      requests.flatMap((q) =>
        channels.map((channel) => io.search(q, channel).catch(() => [])),
      ),
    );
    for (let i = 0; i < 12; i++)
      for (const list of lists) if (list[i]) collect([list[i]]);
  };
  if (!linkedOnly(question)) {
    const initial = searchQuery
      ? [searchQuery]
      : startingQueries(question, deep);
    await searchBatch(initial);
    if (deep) {
      const lead = ranked()[0];
      const leadTerms = terms(lead?.title || '')
        .filter((w) => !core.includes(w))
        .slice(0, 3);
      const focus = core.slice(0, 9).join(' ') || initial[0];
      await searchBatch([
        leadTerms.length
          ? focus + ' ' + leadTerms.join(' ') + ' evidence limitations'
          : focus + ' findings independent sources',
      ]);
    }
  }
  const candidates = ranked();
  const reading = candidates.slice(0, deep ? 6 : urls.length || 3);
  if (candidates.length)
    io.step({
      id: crypto.randomUUID(),
      type: 'search_results',
      reading: candidates.slice(0, 16).map((r) => ({
        content: r.content?.slice(0, 280) || '',
        metadata: { title: r.title, url: r.url },
      })),
    });
  if (reading.length)
    io.step({
      id: crypto.randomUUID(),
      type: 'reading',
      reading: reading.map((r) => ({
        content: '',
        metadata: { title: r.title, url: r.url },
      })),
    });
  const articles = new Map<string, Article>();
  await Promise.all(
    reading.map(async (r) => {
      const article = await io.read(r.url).catch(() => null);
      if (article?.body) articles.set(r.url, article);
    }),
  );
  const findings: Chunk[] = [];
  for (const r of candidates) {
    const host = new URL(r.url).hostname;
    const page =
      host === 'news.google.com' || host === 'www.bing.com'
        ? undefined
        : articles.get(r.url);
    const publishedAt =
      publicationDate(page?.publishedAt) || publicationDate(r.publishedDate);
    if (cutoff !== null && !inPeriod(publishedAt)) continue;
    const passage = page
      ? originalPassage(page.body, searchQuery || question)
      : '';
    const snippet = simple(r.content || '');
    if (!passage && !snippet) continue;
    findings.push({
      content: passage
        ? passage +
          (snippet && !passage.includes(snippet) && !snippet.includes(passage)
            ? '\n\nSearch excerpt: ' + snippet.slice(0, 350)
            : '')
        : snippet.slice(0, 1300),
      metadata: {
        title: page?.title || r.title,
        url: r.url,
        ...(r.author && { author: r.author }),
        retrievedAt: stamp(),
        ...(publishedAt && { publishedAt }),
        ...(passage && { sourcePassage: passage }),
        access: passage ? 'page' : 'snippet',
      },
    });
    if (findings.length >= (deep ? 12 : 8)) break;
  }
  return findings;
}
