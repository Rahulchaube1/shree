export const topics = {
  general: 'General news',
  world: 'World',
  tech: 'Technology',
  science: 'Science',
  finance: 'Business',
  health: 'Health',
  climate: 'Climate',
  sports: 'Sport',
  art: 'Art & culture',
  entertainment: 'Entertainment',
} as const;
export type Topic = keyof typeof topics;
export const editions = {
  IN: ['India · English', 'en-IN', 'IN', 'en'],
  HI: ['भारत · हिन्दी', 'hi', 'IN', 'hi'],
  US: ['United States', 'en-US', 'US', 'en'],
  GB: ['United Kingdom', 'en-GB', 'GB', 'en'],
  AU: ['Australia', 'en-AU', 'AU', 'en'],
  CA: ['Canada', 'en-CA', 'CA', 'en'],
  SG: ['Singapore', 'en-SG', 'SG', 'en'],
  ZA: ['South Africa', 'en-ZA', 'ZA', 'en'],
  FR: ['France', 'fr', 'FR', 'fr'],
  DE: ['Deutschland', 'de', 'DE', 'de'],
  BR: ['Brasil', 'pt-BR', 'BR', 'pt-419'],
  JP: ['日本', 'ja', 'JP', 'ja'],
  KE: ['Kenya', 'en-KE', 'KE', 'en'],
  PK: ['Pakistan', 'en-PK', 'PK', 'en'],
} as const;
export type Edition = keyof typeof editions;
export const views = {
  'for-you': 'For you',
  headlines: 'Headlines',
  following: 'Following',
  local: 'Local',
  watch: 'Watch',
  'fact-checks': 'Fact checks',
  saved: 'Saved',
} as const;
export type View = keyof typeof views;
export type Report = {
  title: string;
  url: string;
  source: string;
  publishedAt: string | null;
};
export type Article = Report & {
  id: string;
  content: string;
  thumbnail: string;
  topic: Topic;
  via: 'publisher' | 'index' | 'search' | 'saved';
  sourceUrl: string;
  feedUrl: string;
  checkedAt?: string;
  related: Report[];
};
export type Feed = {
  blogs: Article[];
  checkedAt: string;
  stale: string[];
  unavailable: string[];
  usedSources: number;
};
export type Video = {
  id: string;
  title: string;
  source: string;
  url: string;
  embed: string | null;
  thumbnail: string;
  publishedAt: string | null;
  checkedAt: string;
  until?: string;
  status: 'live' | 'channel' | 'video';
  evidence: string;
};
export type WatchData = {
  items: Video[];
  checkedAt: string;
  unavailable: string[];
};
export type Profile = {
  edition: Edition;
  activity: boolean;
  places: string[];
  topics: Topic[];
  terms: string[];
  outlets: string[];
  muted: string[];
  hidden: string[];
  saved: Article[];
  inferred: Topic[];
};
export const emptyProfile: Profile = {
  edition: 'IN',
  activity: false,
  places: [],
  topics: [],
  terms: [],
  outlets: [],
  muted: [],
  hidden: [],
  saved: [],
  inferred: [],
};
export type Choice =
  | 'topic'
  | 'term'
  | 'outlet'
  | 'mute'
  | 'hide'
  | 'place'
  | 'save';
export function cleanKey(s: string) {
  return s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}
export function webURL(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length > 3000) return '';
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password) return '';
    u.hash = '';
    for (const key of [...u.searchParams.keys()])
      if (/^utm_|^fbclid$|^gclid$/i.test(key)) u.searchParams.delete(key);
    return u.href;
  } catch {
    return '';
  }
}
export function names(article: Article) {
  const outlets = new Map<string, string>();
  for (const name of [
    article.source,
    ...article.related.map((r) => r.source),
  ]) {
    if (name && !outlets.has(cleanKey(name))) outlets.set(cleanKey(name), name);
  }
  return [...outlets.values()];
}
export function liveNow(v: Video, now = Date.now()) {
  const age = now - Date.parse(v.checkedAt);
  return (
    v.status === 'live' &&
    age >= -60000 &&
    age < 180000 &&
    !!v.until &&
    Date.parse(v.until) > now
  );
}
export function validDate(
  raw: string | undefined,
  now: number,
  maxAge: number,
) {
  const n = Date.parse(raw || '');
  return Number.isFinite(n) && n <= now + 60_000 && now - n <= maxAge
    ? new Date(n).toISOString()
    : null;
}
const patterns: Record<Topic, RegExp> = {
  general: /(?!)/,
  world:
    /\b(?:diploma(?:t|cy)|parliament|election|politics|minister|geopolitic\w*|president|congress|ceasefire|ukraine|legislati\w+|government|supreme court|policy|sanctions|foreign affairs)\b/i,
  tech: /\b(?:artificial intelligence|openai|anthropic|semiconductor|software|developer|technology|tech|coding|programming|robotics|machine learning|cybersecurity|ai|chipmaker|smartphone|internet|cloud computing|startup)\b/i,
  science:
    /\b(?:science|researchers|physics|astronomy|astronaut|spacecraft|nasa|isro|esa|scientists?|planet|galax\w+|telescope|quantum|fossil|neuroscience)\b/i,
  finance:
    /\b(?:business|stocks?|shares?|markets?|investing|investment|finance|banks?|banking|trade|economy|economic|earnings|inflation|tariffs?|rupee|ipo|bond|funding|revenue)\b/i,
  health:
    /\b(?:public health|health|medicine|medical|vaccine|hospital|healthcare|clinical|epidemic|virus|nutrition|drug trial)\b/i,
  climate:
    /\b(?:climate|emissions|renewable|heatwave|environment|wildfire|conservation|biodiversity|carbon|monsoon|floods?|drought|cyclone)\b/i,
  sports:
    /\b(?:sports?|cricket|tennis|athleti\w+|football|basketball|soccer|olympics|premier league|wicket|fifa|ipl|match|championship|grand prix)\b/i,
  art: /\b(?:arts?|culture|museum|exhibition|painting|design|theatre|theater|architecture|literature|gallery|sculpture|fashion)\b/i,
  entertainment:
    /\b(?:movies?|cinema|entertainment|actors?|bollywood|hollywood|music|album|films?|netflix|concert|television|singer)\b/i,
};
export function matchTopics(text: string) {
  return (Object.keys(patterns) as Topic[]).filter((k) =>
    patterns[k].test(text),
  );
}
export function signalsFromTitles(
  rows: { title?: string; createdAt?: string }[],
  now = Date.now(),
): Topic[] {
  const counts = new Map<Topic, number>();
  for (const r of rows.slice(0, 40)) {
    if (!r.title || !validDate(r.createdAt, now, 30 * 864e5)) continue;
    for (const t of matchTopics(r.title.slice(0, 260)))
      counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([t]) => t);
}
export function matchTerm(a: Article, term: string) {
  const target = cleanKey(term);
  if (!target) return false;
  const hay = cleanKey(
    [a.title, a.content, ...a.related.map((r) => r.title)].join(' '),
  );
  return /^[a-z0-9 ]+$/i.test(target)
    ? (' ' + hay.replace(/[^a-z0-9]+/g, ' ') + ' ').includes(' ' + target + ' ')
    : hay.includes(target);
}
export function reasons(a: Article, p: Profile) {
  const r: string[] = [];
  const publishers = names(a).map(cleanKey);
  const outlet = p.outlets.find((o) => publishers.includes(cleanKey(o)));
  if (outlet) r.push('You follow ' + outlet);
  const term = p.terms.find((t) => matchTerm(a, t));
  if (term) r.push('Matches your interest “' + term + '”');
  if (p.topics.includes(a.topic)) r.push('You follow ' + topics[a.topic]);
  if (p.activity && p.inferred.includes(a.topic))
    r.push(
      'Related to recent Qknows searches about ' +
        topics[a.topic].toLowerCase(),
    );
  return r;
}
export function readingOrder(
  items: Article[],
  p: Profile,
  view: View,
  sort: 'briefing' | 'latest',
  now = Date.now(),
) {
  const personal = view === 'for-you' || view === 'following';
  const muted = new Set(personal ? p.muted.map(cleanKey) : []);
  const kept = items
    .filter(
      (a) =>
        !personal ||
        (!p.hidden.includes(a.id) && !muted.has(cleanKey(a.source))),
    )
    .map((a) => ({
      ...a,
      related: a.related.filter((r) => !muted.has(cleanKey(r.source))),
    }));
  const weighted = kept
    .map((a) => {
      const why = reasons(a, p),
        date = Date.parse(a.publishedAt || '') || 0;
      const follows =
        p.topics.includes(a.topic) ||
        p.outlets.some((o) =>
          names(a).some((n) => cleanKey(o) === cleanKey(n)),
        ) ||
        p.terms.some((t) => matchTerm(a, t));
      const fresh = 20 / (1 + Math.max(0, now - date) / 3600000 / 18);
      const score =
        fresh +
        Math.min(4, names(a).length - 1) * 1.7 +
        (view === 'for-you' || view === 'following'
          ? Math.min(3, why.length) * 9
          : 0);
      return { a, date, score, follows };
    })
    .filter((x) => view !== 'following' || x.follows);
  return weighted
    .sort(
      (a, b) =>
        (sort === 'latest' ? b.date - a.date : b.score - a.score) ||
        b.date - a.date ||
        a.a.id.localeCompare(b.a.id),
    )
    .map((x) => x.a);
}
