import { doc, plain, record, result, words } from '../source';
import type { Lookup } from '../types';
const publishers = [
  {
    name: 'Euronews Travel',
    edition: 'news',
    label: 'News',
    url: 'https://www.euronews.com/rss?level=vertical&name=travel',
  },
  {
    name: 'Travel And Tour World',
    edition: 'news',
    label: 'Trade reporting',
    url: 'https://www.travelandtourworld.com/feed/',
  },
  {
    name: 'Nomadic Matt',
    edition: 'guides',
    label: 'Independent travel writing',
    url: 'https://www.nomadicmatt.com/travel-blog/feed/',
  },
  {
    name: 'UK Foreign, Commonwealth & Development Office',
    edition: 'advice',
    label: 'Official advisory',
    url: 'https://www.gov.uk/foreign-travel-advice.atom',
  },
];
export const travelStories: Lookup = async ({ edition, q }) => {
  const sources = publishers.filter(
    (p) => edition === 'all' || p.edition === edition,
  );
  const reads = await Promise.allSettled(
    sources.map(async (p) => {
      const d = await doc(p.url, true);
      return Array.from(d.querySelectorAll('item, entry'))
        .flatMap((el) => {
          const get = (s: string) =>
            el.querySelector(s)?.textContent?.trim() || '';
          const title = plain(get('title')),
            link =
              el.querySelector('link[rel="alternate"]')?.getAttribute('href') ||
              get('link');
          const time = Date.parse(
            get('pubDate') || get('published') || get('updated'),
          );
          const description = plain(get('description') || get('summary'), 480);
          if (
            !link ||
            !title ||
            !Number.isFinite(time) ||
            !words(q, title, description, p.name)
          )
            return [];
          const creator =
            el.getElementsByTagName('dc:creator')[0]?.textContent ||
            get('author > name');
          return [
            record(
              p.name,
              title,
              link,
              { Edition: p.label, Author: creator },
              {
                date: new Date(time).toISOString(),
                dateLabel: 'Publisher date',
                description,
                links: [{ name: 'Publisher feed', url: p.url }],
              },
            ),
          ];
        })
        .slice(0, 18);
    }),
  );
  if (reads.every((r) => r.status === 'rejected'))
    throw Error('Travel feeds unavailable');
  const missing = sources
    .filter((s, i) => reads[i].status === 'rejected')
    .map((s) => s.name);
  return result(
    reads
      .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      .sort((a, b) => b.date!.localeCompare(a.date!)),
    'Stories are ordered by the publisher’s timestamp. ' +
      (missing.length
        ? 'Unavailable on this check: ' + missing.join(', ') + '.'
        : ''),
  );
};
