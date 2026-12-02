import {
  address,
  crossrefList,
  doc,
  json,
  plain,
  record,
  result,
  rows,
  words,
  type Row,
} from './source';
import type { Lookup } from './types';

const feeds: Record<string, [string, string]> = {
  world: ['BBC News', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
  business: ['BBC News', 'https://feeds.bbci.co.uk/news/business/rss.xml'],
  science: [
    'BBC News',
    'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
  ],
  un: ['UN News', 'https://news.un.org/feed/subscribe/en/news/all/rss.xml'],
};
export const publisherFeeds: Record<string, Lookup> = {
  async dispatches({ edition, q }) {
    const [publisher, url] = feeds[edition],
      d = await doc(url, true),
      channel = d.querySelector('channel');
    if (!channel) throw Error('Invalid publisher feed');
    const items = Array.from(channel.querySelectorAll('item')).map((node) => {
      const tag = (k: string) =>
        node.getElementsByTagName(k)[0]?.textContent || '';
      const parsed = Date.parse(tag('pubDate'));
      return record(
        publisher,
        tag('title'),
        tag('link'),
        {
          Feed: channel.querySelector('title')?.textContent,
          Topic: tag('category'),
        },
        {
          description: tag('description'),
          date: Number.isFinite(parsed)
            ? new Date(parsed).toISOString()
            : undefined,
          dateLabel: 'Published',
          image:
            node
              .getElementsByTagName('media:thumbnail')[0]
              ?.getAttribute('url') || undefined,
        },
      );
    });
    return result(
      items
        .filter((p) => words(q, p.title, p.description))
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    );
  },
  async 'release-notes'({ project, channel }) {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
    };
    if (process.env.QKNOWS_GITHUB_TOKEN)
      headers.Authorization = 'Bearer ' + process.env.QKNOWS_GITHUB_TOKEN;
    const data = await json(
      address('https://api.github.com/repos/' + project + '/releases', {
        per_page: 35,
      }),
      { headers },
    );
    return result(
      rows(data)
        .filter(
          (r) =>
            !r.draft &&
            (channel === 'all' || (channel === 'preview') === r.prerelease),
        )
        .map((r) =>
          record(
            'GitHub · ' + project,
            r.name || r.tag_name,
            r.html_url,
            {
              Version: r.tag_name,
              Channel: r.prerelease ? 'Prerelease' : 'Stable',
              Repository: project,
              Publisher: r.author?.login,
            },
            {
              date: r.published_at,
              dateLabel: 'Published',
              description: plain(r.body, 700),
            },
          ),
        ),
    );
  },
  async 'team-calendar'({ team, status }) {
    const parts = team.split('/'),
      id = parts.pop(),
      url =
        'https://site.api.espn.com/apis/site/v2/sports/' +
        parts.join('/') +
        '/teams/' +
        id +
        '/schedule';
    const calendars = await Promise.all(
      (status === 'all'
        ? [url, url + '?fixture=true']
        : [status === 'upcoming' ? url + '?fixture=true' : url]
      ).map((path) => json(path)),
    );
    const events = new Map<string, Row>();
    for (const d of calendars)
      for (const e of rows(d.events)) events.set(e.id, e);
    const dated = [...events.values()].sort((a, b) =>
      String(a.date).localeCompare(String(b.date)),
    );
    const now = new Date().toISOString(),
      future = dated.filter(
        (e) =>
          e.date >= now || e.competitions?.[0]?.status?.type?.state === 'in',
      );
    const past = dated.filter((e) => !future.includes(e)).reverse();
    return result(
      [...future, ...past].flatMap((e) => {
        const c = e.competitions?.[0],
          state = c?.status?.type;
        if (!c || !state) return [];
        if (
          (status === 'upcoming' && state.state !== 'pre') ||
          (status === 'final' && !state.completed)
        )
          return [];
        const competitors = rows(c.competitors);
        return [
          record(
            'ESPN',
            e.name,
            e.links?.[0]?.href,
            {
              Status: state.detail || state.description,
              Venue: c.venue?.fullName,
              Season: calendars[0].season?.displayName,
              ...Object.fromEntries(
                competitors.map((t) => [
                  t.team.displayName,
                  state.state === 'pre'
                    ? t.homeAway
                    : (t.score?.displayValue ?? t.score?.value ?? t.homeAway),
                ]),
              ),
            },
            {
              date: e.date,
              dateLabel: 'Fixture time',
              status: state.completed
                ? 'final'
                : state.state === 'in'
                  ? 'in-play'
                  : 'scheduled',
            },
          ),
        ];
      }),
    );
  },
  async 'python-packages'(v) {
    const d = await json(
      'https://pypi.org/pypi/' + encodeURIComponent(v.package) + '/json',
    ).catch((e) => {
      if (e instanceof Error && e.message === 'Source HTTP 404') return null;
      throw e;
    });
    if (d === null) return result([]);
    const pkg = d.info?.name;
    if (!pkg || !d.releases) throw Error('Invalid package metadata');
    return result(
      Object.entries(d.releases)
        .flatMap(([version, raw]) => {
          const files = rows(raw);
          if (!files.length) return [];
          const latest = files.reduce((a, b) =>
            String(a.upload_time_iso_8601) > String(b.upload_time_iso_8601)
              ? a
              : b,
          );
          const py = [
            ...new Set(files.map((f) => f.requires_python).filter(Boolean)),
          ].join(' · ');
          return [
            record(
              'Python Package Index',
              pkg + ' ' + version,
              'https://pypi.org/project/' +
                encodeURIComponent(pkg) +
                '/' +
                encodeURIComponent(version) +
                '/',
              {
                Version: version,
                'Python requirement': py,
                'Distribution formats': [
                  ...new Set(files.map((f) => f.packagetype)),
                ].join(' · '),
                'Published files': files.length,
                Yanked: files.every((f) => f.yanked)
                  ? 'All files yanked'
                  : files.some((f) => f.yanked)
                    ? 'Some files yanked'
                    : 'No files marked yanked',
                'Latest uploaded file': latest.filename,
                'File SHA-256': latest.digests?.sha256,
              },
              {
                date: latest.upload_time_iso_8601,
                dateLabel: 'Last file uploaded',
              },
            ),
          ];
        })
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 24),
    );
  },
  async 'publication-updates'({ kind, q }) {
    const d = await crossrefList(
      address('https://api.crossref.org/works', {
        filter: 'update-type:' + kind,
        mailto: 'support@everestqai.com',
        query: q,
        rows: 24,
        sort: 'updated',
      }),
    );
    return publicationNotices(rows(d.message?.items), kind);
  },
  async 'tv-guide'({ countryCode, day, q }) {
    const d = await json(
      address('https://api.tvmaze.com/schedule', {
        country: countryCode,
        date: day,
      }),
    );
    return result(
      rows(d)
        .filter((p) =>
          words(
            q,
            p.name,
            p.show?.name,
            p.show?.network?.name,
            p.show?.webChannel?.name,
          ),
        )
        .map((p) => {
          const channel = p.show?.network || p.show?.webChannel;
          return record(
            'TVmaze',
            p.show?.name + ' · ' + p.name,
            p.url,
            {
              Channel: channel?.name,
              'Local airtime': p.airtime,
              'Channel time zone': channel?.country?.timezone,
              Season: p.season,
              Episode: p.number,
              'Runtime (minutes)': p.runtime,
              Genre: p.show?.genres?.join(', '),
            },
            {
              date: p.airstamp || p.airdate,
              dateLabel: 'Scheduled start',
              description: p.summary,
              links: p.show?.url
                ? [{ name: 'Series details', url: p.show.url }]
                : [],
            },
          );
        }),
    );
  },
};

function publicationNotices(works: Row[], kind: string) {
  return result(
    works.flatMap((p) =>
      rows(p['update-to'] || [])
        .filter((u) => u.type === kind && u.DOI)
        .map((u) =>
          record(
            'Crossref',
            p.title?.[0] || p.DOI,
            address(
              'https://api.crossref.org/works/' + encodeURIComponent(p.DOI),
              { mailto: 'support@everestqai.com' },
            ),
            {
              'Notice type': u.label || u.type,
              'Notice DOI': p.DOI,
              'Affected DOI': u.DOI,
              Publisher: p.publisher,
              'Relationship supplied by': u.source,
            },
            {
              id: u.DOI,
              sourceKey: p.DOI,
              date: u.updated?.['date-time']?.slice(0, 10),
              dateLabel: 'Notice date',
              links: [
                {
                  name: 'Read the affected work',
                  url: 'https://doi.org/' + u.DOI,
                },
                {
                  name: 'Read the published notice',
                  url: 'https://doi.org/' + p.DOI,
                },
              ],
            },
          ),
        ),
    ),
  );
}
export async function checkPublicationNotice(doi: string, kind: string) {
  const d = await json(
    address('https://api.crossref.org/works/' + encodeURIComponent(doi), {
      mailto: 'support@everestqai.com',
    }),
  );
  if (!d.message?.DOI) throw Error('Publication not returned');
  return publicationNotices([d.message], kind);
}
