import { discover } from '../discover/feed';
import { watch } from '../discover/video';
import { liveNow } from '../discover/model';
import { address, doc, json, record, result, rows, words } from './source';
import type { Row } from './source';
import type { Lookup } from './types';

function news(view: string): Lookup {
  return async ({ q, edition }) => {
    const params = new URLSearchParams({ view, edition: edition || 'IN' });
    const topic = (
      { technology: 'tech', 'scientific discovery': 'science' } as Record<
        string,
        string
      >
    )[q?.toLowerCase()];
    if (topic) params.set('topic', topic);
    else if (q) params.set('q', q);
    const data = await discover(params);
    if (!data.usedSources && data.unavailable.length)
      throw Error('News sources unavailable');
    const list = data.blogs.map((p) =>
      record(
        p.source,
        p.title,
        p.url,
        { Topic: p.topic },
        {
          description: p.content,
          image: p.thumbnail,
          date: p.publishedAt || undefined,
          dateLabel: 'Published',
          links: p.related.map((s) => ({ name: s.source, url: s.url })),
        },
      ),
    );
    return {
      ...result(
        list,
        data.unavailable.length
          ? 'Some publishers could not be reached.'
          : undefined,
      ),
      checkedAt: data.checkedAt,
      stale: data.stale.length > 0,
    };
  };
}
export const coverage: Record<string, Lookup> = {
  headlines: news('headlines'),
  checks: news('fact-checks'),
  reporting: news('headlines'),
  async broadcasts() {
    const data = await watch();
    if (!data.items.length && data.unavailable.length)
      throw Error('Broadcasts unavailable');
    return {
      ...result(
        data.items.map((p) =>
          record(
            p.source,
            p.title,
            p.url,
            {
              Programme: liveNow(p)
                ? 'Live now'
                : p.status === 'video'
                  ? 'Video report'
                  : 'Publisher channel',
              Evidence: p.evidence,
            },
            {
              date: p.publishedAt || undefined,
              dateLabel: 'Published',
              image: p.thumbnail,
            },
          ),
        ),
        data.unavailable.length
          ? 'Some channels could not be checked.'
          : undefined,
      ),
      checkedAt: data.checkedAt,
      more: '/discover?view=watch',
    };
  },
  async scores({ league, day, q }) {
    const api = address(
        'https://site.api.espn.com/apis/site/v2/sports/' +
          league +
          '/scoreboard',
        { dates: day.replaceAll('-', '') },
      ),
      d = await json(api);
    return result(
      rows(d.events)
        .filter((e) => words(q, e.name, e.shortName))
        .map((e) => {
          const c = e.competitions[0],
            t = c.status?.type || e.status.type,
            teams = c.competitors || [],
            data: Record<string, unknown> = {
              Competition: d.leagues?.[0]?.name,
              Status: t.detail || t.description,
              Venue: c.venue?.fullName,
            };
          const scores: Record<string, unknown> = {};
          if (t.state !== 'pre') {
            for (const team of teams)
              scores[team.team.displayName] = team.score;
            for (const team of teams)
              for (const stat of (team.statistics || []).slice(0, 3))
                data[
                  team.team.abbreviation +
                    ' · ' +
                    (stat.displayName || stat.name)
                ] = stat.displayValue;
          }
          return record(
            'ESPN',
            e.name,
            e.links?.[0]?.href || api,
            { ...scores, ...data },
            {
              id: e.id,
              date: e.date,
              dateLabel: 'Scheduled start',
              status:
                t.state === 'in'
                  ? 'in-play'
                  : t.state === 'post'
                    ? 'final'
                    : 'scheduled',
            },
          );
        }),
      d.leagues?.[0]?.season?.displayName,
    );
  },
  async cricket({ q }) {
    const d = await doc('https://static.cricinfo.com/rss/livescores.xml', true),
      updated = d.querySelector('channel > pubDate')?.textContent || undefined;
    return result(
      Array.from(d.querySelectorAll('item'))
        .filter((i) => words(q, i.querySelector('title')?.textContent))
        .map((i) => {
          const source =
              i.querySelector('guid')?.textContent ||
              i.querySelector('link')?.textContent ||
              '',
            id = source.match(/match\/(\d+)\.html/)?.[1];
          return record(
            'ESPNcricinfo',
            i.querySelector('title')?.textContent,
            id
              ? 'https://www.espncricinfo.com/ci/engine/match/' + id + '.html'
              : source,
            { 'Match ID': id },
            { date: updated, dateLabel: 'Scoreboard issued' },
          );
        }),
    );
  },
  async standings({ league, q }) {
    const api =
        'https://site.api.espn.com/apis/v2/sports/' + league + '/standings',
      d = await json(api);
    const groups = d.children || [d];
    return result(
      rows(groups).flatMap((g) =>
        rows(g.standings?.entries || [])
          .filter((p) => words(q, p.team.displayName, p.team.abbreviation))
          .map((p) => {
            const s: Record<string, unknown> = { Group: g.name };
            for (const a of p.stats || [])
              if (
                [
                  'rank',
                  'playoffSeed',
                  'gamesPlayed',
                  'wins',
                  'losses',
                  'ties',
                  'points',
                  'pointDifferential',
                  'winPercent',
                  'gamesBehind',
                  'streak',
                  'leagueWinPercent',
                  'goalsFor',
                  'goalsAgainst',
                ].includes(a.name)
              )
                s[a.displayName || a.name] = a.displayValue ?? a.value;
            return record(
              'ESPN',
              p.team.displayName,
              p.team.links?.[0]?.href || g.standings.links?.[0]?.href || api,
              s,
              { image: p.team.logos?.[0]?.href },
            );
          }),
      ),
    );
  },
};
