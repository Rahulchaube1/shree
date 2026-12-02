import type { Article, Report } from './model';
import { cleanKey } from './model';
const titleKey = (s: string) =>
  cleanKey(s)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const identity = (r: Report) => cleanKey(r.source) + '|' + titleKey(r.title);
const asReport = ({ title, url, source, publishedAt }: Report): Report => ({
  title,
  url,
  source,
  publishedAt,
});

export function groupCoverage(articles: Article[]): Article[] {
  const parent = articles.map((_, i) => i);
  function group(i: number) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  function join(a: number, b: number) {
    parent[group(b)] = group(a);
  }
  const links = new Map<string, number>(),
    direct = new Map<string, Map<string, number>>();
  articles.forEach((a, i) => {
    for (const r of [a, ...a.related]) {
      const other = links.get(r.url);
      if (other !== undefined) join(i, other);
      else links.set(r.url, i);
    }
    if (a.via === 'publisher') {
      const key = identity(a);
      if (!direct.has(key)) direct.set(key, new Map());
      direct.get(key)!.set(a.url, i);
    }
  });
  // An index often wraps a publisher's URL. Replace that wrapper only when
  // the outlet and full headline identify one contemporaneous publisher article.
  articles.forEach((a, i) => {
    if (a.via !== 'index') return;
    for (const r of [a, ...a.related]) {
      if (titleKey(r.title).length < 24) continue;
      const candidates = direct.get(identity(r));
      if (!candidates) continue;
      const close = [...candidates.values()].filter(
        (j) =>
          Math.abs(
            Date.parse(a.publishedAt!) - Date.parse(articles[j].publishedAt!),
          ) <=
          36 * 3600000,
      );
      if (close.length === 1) join(i, close[0]);
    }
  });
  const groups = new Map<number, Article[]>();
  articles.forEach((a, i) => {
    const key = group(i);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(a);
  });
  return [...groups.values()].map((g) => {
    const lead = [...g].sort(
      (a, b) =>
        Number(b.via === 'publisher') - Number(a.via === 'publisher') ||
        Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!),
    )[0];
    const related = new Map<string, Report>(),
      urls = new Set([lead.url]);
    for (const item of [
      ...g.filter((x) => x.via === 'publisher'),
      ...g,
      ...g.flatMap((x) => x.related),
    ]) {
      const key = identity(item);
      if (key === identity(lead) || urls.has(item.url) || related.has(key))
        continue;
      related.set(key, asReport(item));
      urls.add(item.url);
    }
    return { ...lead, related: [...related.values()].slice(0, 10) };
  });
}
