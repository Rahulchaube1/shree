import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
// The application uses bundler resolution. Scope the equivalent Node lookup to
// the Discover modules under test.
registerHooks({
  resolve(specifier, context, next) {
    if (
      context.parentURL?.includes('/src/lib/discover/') &&
      /^\.\/[\w-]+$/.test(specifier)
    )
      return next(specifier + '.ts', context);
    return next(specifier, context);
  },
});
const {
  readingOrder,
  emptyProfile,
  signalsFromTitles,
  names,
  liveNow,
  webURL,
} = await import('../src/lib/discover/model.ts');
const { makeParser } = await import('../src/lib/discover/rss.ts');
const { groupCoverage } = await import('../src/lib/discover/coverage.ts');
const { channelListing, clipsFrom, playerURL } =
  await import('../src/lib/discover/video.ts');
const { feedCache } = await import('../src/lib/discover/cache.ts');
const now = Date.parse('2026-12-02T12:00:00Z'),
  date = new Date(now).toISOString();
const source = {
  id: 'paper',
  name: 'Morning Paper',
  url: 'https://example.org/feed',
  hosts: ['example.org'],
  topic: 'general',
};
const a = {
  id: 'a',
  title: 'Chipmaker introduces a new semiconductor process',
  url: 'https://example.org/news/a',
  source: 'Morning Paper',
  publishedAt: date,
  via: 'publisher',
  sourceUrl: 'https://example.org',
  feedUrl: source.url,
  content: '',
  thumbnail: '',
  topic: 'tech',
  related: [],
};
function rss(xml, s = source) {
  const p = makeParser(s, now);
  for (let i = 0; i < xml.length; i += 37) p.write(xml.slice(i, i + 37));
  p.close();
  return p.items;
}
test('an RSS entry needs a publisher address and a real date, and can have no photograph', () => {
  const items = (link, at) =>
    '<item><title>Headlines &amp; science</title><link>' +
    link +
    '</link><pubDate>' +
    at +
    '</pubDate><description><![CDATA[<p>A &amp; B report on the findings.</p>]]></description></item>';
  const rows = rss(
    '<rss><channel>' +
      items(a.url + '?utm_source=feed', date) +
      items('https://wrong.example/stolen', date) +
      items(a.url, '2027-01-01') +
      items(a.url, '') +
      '</channel></rss>',
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].via, 'publisher');
  assert.equal(rows[0].url, a.url);
  assert.equal(rows[0].thumbnail, '');
  assert.equal(rows[0].content, 'A & B report on the findings.');
  assert.equal(rows[0].topic, 'science');
});
test('index coverage preserves alternate publishers without assigning dates or verification to them', () => {
  const u = 'https://news.google.com/rss/articles/1',
    v = 'https://news.google.com/rss/articles/2';
  const [section] = rss(
    '<rss><channel><item><title>' +
      a.title +
      ' - Morning Paper</title><link>' +
      u +
      '</link><source url="https://example.org">Morning Paper</source><pubDate>' +
      date +
      '</pubDate><description><![CDATA[<ol><li><a href="' +
      v +
      '">Researchers explain the new process</a>&nbsp;<font color="#333">Evening News</font></li></ol>]]></description></item></channel></rss>',
    { ...source, id: 'google-technology', hosts: ['news.google.com'] },
  );
  assert.equal(section.via, 'index');
  assert.equal(section.content, '');
  assert.equal(section.related[0].publishedAt, null);
  const [group] = groupCoverage([section, a]);
  assert.equal(group.url, a.url);
  assert.deepEqual(names(group), ['Morning Paper', 'Evening News']);
  assert.equal(group.related[0].url, v);
  const older = { ...a, publishedAt: '2026-11-25T12:00:00Z' };
  assert.equal(groupCoverage([section, older]).length, 2);
  assert.equal(
    groupCoverage([a, { ...a, id: 'x', url: a.url + '2' }]).length,
    2,
  );
});
test('personal interests rank For you and cannot reorder the shared headlines', () => {
  const other = {
    ...a,
    id: 'b',
    title: 'A new telescope studies a nearby planet',
    topic: 'science',
    url: a.url + '2',
    publishedAt: new Date(now + 5000).toISOString(),
    source: 'Planet Desk',
  };
  const profile = {
    ...emptyProfile,
    topics: ['tech'],
    terms: ['semiconductor'],
    hidden: ['b'],
    muted: ['Planet Desk'],
  };
  assert.deepEqual(
    readingOrder([other, a], profile, 'for-you', 'briefing', now).map(
      (x) => x.id,
    ),
    ['a'],
  );
  assert.deepEqual(
    readingOrder([other, a], profile, 'headlines', 'latest', now).map(
      (x) => x.id,
    ),
    ['b', 'a'],
  );
  assert.deepEqual(
    readingOrder(
      [other, a],
      { ...emptyProfile, terms: ['semiconductor'] },
      'following',
      'briefing',
      now,
    ).map((x) => x.id),
    ['a'],
  );
  assert.deepEqual(
    signalsFromTitles(
      [
        { title: 'Write software for a chipmaker', createdAt: date },
        { title: 'A clinical vaccine trial', createdAt: '2025-10-30' },
      ],
      now,
    ),
    ['tech'],
  );
  assert.equal(webURL('javascript:alert(1)'), '');
});
const ch = {
  id: 'aje',
  title: 'Al Jazeera English',
  source: 'Al Jazeera English',
  url: 'https://www.aljazeera.com/video/live',
};
const listing = (event, embed = 'https://www.youtube.com/embed/gCNeDWCI0vo') =>
  channelListing(
    '<script type="application/ld+json">' +
      JSON.stringify({
        '@graph': [
          {
            '@type': 'VideoObject',
            name: 'Al Jazeera English Live',
            publication: event,
            embedUrl: embed,
          },
        ],
      }) +
      '</script>',
    ch,
    now,
  );
test('a live label requires a current broadcast event and expires between refreshes', () => {
  const ev = {
    '@type': 'BroadcastEvent',
    isLiveBroadcast: 'http://schema.org/True',
    startDate: '2026-12-02T11:00:00Z',
    endDate: '2026-12-02T13:00:00Z',
  };
  const v = listing(ev);
  assert.equal(v.status, 'live');
  assert.match(v.embed, /youtube-nocookie/);
  assert.equal(liveNow(v, now), true);
  assert.equal(liveNow(v, now + 185000), false);
  for (const unavailable of [
    null,
    { ...ev, endDate: date },
    { ...ev, startDate: '2026-12-03' },
    { ...ev, isLiveBroadcast: false },
  ])
    assert.equal(listing(unavailable).status, 'channel');
  assert.equal(playerURL('https://example.org/embed/gCNeDWCI0vo', 'aje'), null);
});
test('recordings require a recent dated upload on the broadcaster’s own channel', () => {
  const row = {
    id: 'xabc',
    'owner.username': 'euronews-en',
    'owner.id': 'xm13vs',
    onair: false,
    mode: 'vod',
    status: 'published',
    title: 'LIVE coverage in review',
    url: 'https://www.dailymotion.com/video/xabc',
    allow_embed: true,
    created_time: now / 1000,
  };
  const clips = clipsFrom(
    [
      row,
      { ...row, 'owner.id': 'someone_else' },
      { ...row, created_time: 0 },
      { ...row, mode: 'live' },
    ],
    now,
  );
  assert.equal(clips.length, 1);
  assert.equal(clips[0].status, 'video');
});
test('concurrent refreshes share a fetch and report bounded stale fallback', async () => {
  const read = feedCache(0, 60000, 2);
  let calls = 0;
  const load = async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 8));
    return ['published'];
  };
  const [a, b] = await Promise.all([read('feed', load), read('feed', load)]);
  assert.equal(calls, 1);
  assert.deepEqual(a, b);
  const stale = await read('feed', async () => {
    throw Error('outage');
  });
  assert.equal(stale.stale, true);
  assert.equal(stale.time, a.time);
  await assert.rejects(
    read('new', async () => {
      throw Error('unavailable');
    }),
  );
});

test('a broadcaster can publish an official channel player independently of its on-air state', () => {
  const url = 'https://www.euronews.com/embed/live';
  const station = {
    id: 'euronews',
    source: 'Euronews',
    title: 'Euronews English',
    url: 'https://www.euronews.com/live',
  };
  const schema = {
    '@type': 'VideoObject',
    name: 'Euronews.com',
    embedURL: url,
  };
  const record = channelListing(
    '<script type="application/ld+json">' +
      JSON.stringify(schema) +
      '</script>',
    station,
    now,
  );
  assert.equal(record.status, 'channel');
  assert.equal(record.embed, url);
  assert.equal(playerURL('https://www.euronews.com/other', 'euronews'), null);
  assert.equal(playerURL('https://example.com/embed/live', 'euronews'), null);
});
