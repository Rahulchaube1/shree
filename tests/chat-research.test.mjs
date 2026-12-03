import test from 'node:test';
import assert from 'node:assert/strict';
import {
  citedPassages,
  citedBibliography,
  sourceCounts,
  citedSourceIds,
  comparePassage,
  defaultFilters,
  publicDomain,
  relatedResearch,
  renderCitations,
  searchTopic,
  socialReply,
} from '../src/lib/searchNotes.ts';
import {
  investigate,
  originalPassage,
  publicationDate,
  startingQueries,
} from '../src/lib/agents/search/investigate.ts';

const now = () => new Date('2026-12-03T12:00:00Z');
const first =
  'Heat pumps transfer heat from the surrounding air and use electricity to circulate a refrigerant through the system.';
const second =
  'The field study reports a wide range in efficiency depending on the flow temperature and the outdoor climate.';
const items = [
  {
    url: 'https://agency.example/data?utm_source=abc',
    title: 'Heat pump field monitoring data',
    content: 'Monitoring data with seasonal results.',
    publishedDate: '2026-12-02',
  },
  {
    url: 'https://journal.example/study',
    title: 'Heat pumps in a cold climate',
    content: second,
    publishedDate: '2026-11-05',
  },
  {
    url: 'https://other.example/review',
    title: 'Third report on heat pumps',
    content: 'Evidence on heat pumps from elsewhere.',
  },
];
const sources = items.map((i) => ({
  metadata: { url: i.url, title: i.title },
  content: i.content,
}));

test('greetings and typos are conversational without intercepting questions', () => {
  for (const q of ['helo', 'Hey there!!', 'hi 👋', 'THANK YOU', 'नमस्ते'])
    assert.ok(socialReply(q));
  for (const q of [
    'hello world in Python',
    'Hey, what is HELO in SMTP?',
    'Hello Kitty stock price',
    'hi-speed rail',
    '',
  ])
    assert.equal(socialReply(q), null);
  assert.match(
    searchTopic('What about India?', [
      { role: 'user', content: 'Electricity generation in Nepal' },
    ]),
    /Electricity generation in Nepal/,
  );
  assert.equal(
    searchTopic('How do heat pumps work?', [
      { role: 'user', content: 'Unrelated topic' },
    ]),
    'How do heat pumps work?',
  );
});

test('citations count only real references in prose and preserve code and Markdown links', () => {
  const text =
    'A finding from the field study [1][2]. Another finding [2, 3]. Unknown [456].\n' +
    'Use \x60list[2]\x60, [1](https://example.org) and [2FA](https://example.org). <think>draft [2]</think>\n\x60\x60\x60js\nvalues[1]\n\x60\x60\x60';
  assert.deepEqual(citedSourceIds(text, sources), [1, 2, 3]);
  assert.deepEqual(citedPassages(text, sources)[0], {
    text: 'A finding from the field study',
    sourceIds: [1, 2],
  });
  assert.deepEqual(
    citedSourceIds(
      '\x60x[1]\x60 [2](https://x.org) \n\x60\x60\x60js\nx[3]\n\x60\x60\x60',
      sources,
    ),
    [],
  );
  const html = renderCitations(text, sources);
  assert.equal((html.match(/<citation /g) || []).length, 4);
  assert.ok(html.includes('[456]'));
  assert.ok(html.includes('\x60list[2]\x60'));
  assert.equal(
    renderCitations(
      'No [1]',
      ['bad'].map(() => ({
        metadata: { url: 'javascript:bad()' },
        content: '',
      })),
    ),
    'No [1]',
  );
  assert.ok(
    relatedResearch('Seasonal efficiency', text, sources).some((q) =>
      q.includes('cold climate'),
    ),
  );
});

test('scope validates hosts and publication precision and compares literal source passages', () => {
  assert.equal(publicDomain('HTTPS://www.NASA.gov/'), 'nasa.gov');
  for (const name of [
    '*',
    'one..example',
    'nasa.gov/login',
    'https://user@NASA.gov',
    'localhost',
    '10.0.0.1',
  ])
    assert.equal(publicDomain(name), null);
  assert.equal(publicationDate('2026'), undefined);
  assert.equal(publicationDate('no date'), undefined);
  assert.equal(
    comparePassage(first, first.replace(' heat ', '\nheat  ')),
    'matched',
  );
  assert.equal(
    comparePassage(first, first.replace('electricity', 'diesel')),
    'missing',
  );
  assert.equal(comparePassage('', first), 'unavailable');
});

test('deep searches fan out, follow a result, and keep page text distinct from index excerpts', async () => {
  const queries = [],
    steps = [],
    reads = [];
  const output = await investigate(
    'Compare heat pumps and gas boilers',
    ['web'],
    defaultFilters,
    true,
    {
      search: async (q) => {
        queries.push(q);
        return items;
      },
      read: async (url) => {
        reads.push(url);
        return {
          title: 'Heat pump data',
          body: url.includes('agency.') ? first + ' ' + second : '',
        };
      },
      step: (s) => steps.push(s),
      now,
    },
  );
  assert.ok(queries.includes('heat pumps') && queries.includes('gas boilers'));
  assert.ok(queries.at(-1).includes('monitoring'));
  assert.equal(steps.filter((s) => s.type === 'searching').length, 2);
  assert.equal(output.length, 3);
  assert.equal(reads.length, 3);
  assert.equal(output[0].metadata.url, 'https://agency.example/data');
  assert.equal(output[0].metadata.access, 'page');
  assert.ok((first + ' ' + second).includes(output[0].metadata.sourcePassage));
  assert.equal(output[1].metadata.access, 'snippet');
  assert.equal(output[1].metadata.sourcePassage, undefined);
  assert.equal(
    originalPassage('Verify you are human. ' + first, 'heat pump'),
    '',
  );
});

test('website and date restrictions apply to returned evidence even when providers ignore them', async () => {
  const rows = [
    ...items,
    {
      url: 'https://agency.example.attacker.example/other',
      title: 'Wrong site',
      content: first,
      publishedDate: '2026-12-03',
    },
    {
      url: 'https://charts.agency.example/x',
      title: 'Old report',
      content: first,
      publishedDate: '2025-08-12',
    },
    {
      url: 'https://agency.example/y',
      title: 'Undated report',
      content: first,
    },
    {
      url: 'https://agency.example/z',
      title: 'Future report',
      content: first,
      publishedDate: '2026-12-09',
    },
  ];
  const queries = [];
  const output = await investigate(
    'heat pumps',
    ['news'],
    { period: 'week', domains: ['agency.example'] },
    false,
    {
      search: async (q, channel) => {
        queries.push(q);
        assert.equal(channel, 'news');
        return rows;
      },
      read: async () => ({ title: '', body: '' }),
      step: () => {},
      now,
    },
  );
  assert.deepEqual(
    output.map((s) => s.metadata.url),
    ['https://agency.example/data'],
  );
  assert.equal(output[0].metadata.access, 'snippet');
  assert.equal(queries.length, 1);
  assert.match(queries[0], /^site:agency\.example/);
});

test('explicit source reading stays with the supplied pages and reports unavailable originals honestly', async () => {
  const reads = [];
  let searches = 0;
  const output = await investigate(
    'Read https://agency.example/report and https://missing.example/page.',
    ['web'],
    defaultFilters,
    true,
    {
      search: async () => {
        searches++;
        return items;
      },
      read: async (url) => {
        reads.push(url);
        return {
          title: 'Original',
          body: url.includes('agency.') ? first : '',
        };
      },
      step: () => {},
      now,
    },
  );
  assert.equal(searches, 0);
  assert.equal(reads.length, 2);
  assert.equal(output.length, 1);
  assert.equal(output[0].metadata.url, 'https://agency.example/report');
  assert.deepEqual(
    startingQueries(
      'What powers a heat pump? How is its efficiency measured?',
      true,
    ).slice(1),
    ['What powers a heat pump', 'How is its efficiency measured?'],
  );
});

test('RIS exports use cited sources once and omit private document URLs', () => {
  const references = [
    {
      content: first,
      metadata: {
        title: 'Field report\nER  - injected',
        url: 'https://agency.example/report',
        publishedAt: '2026-10-01',
        retrievedAt: '2026-12-03T08:00:00Z',
        sourcePassage: first,
      },
    },
    {
      content: 'uncited',
      metadata: {
        title: 'Uncited paper',
        url: 'https://journal.example/unused',
      },
    },
    {
      content: 'local',
      metadata: { title: 'My file', url: 'file_id://testfile' },
    },
    {
      content: second,
      metadata: {
        title: 'Field report',
        url: 'https://agency.example/report',
        sourcePassage: second,
      },
    },
  ];
  const body = 'One claim [1][4]. Another [3].\n## Sources\n[2] Unused';
  const ids = citedSourceIds(body, references);
  assert.deepEqual(ids, [1, 3, 4]);
  assert.deepEqual(sourceCounts(references, ids), {
    cited: 2,
    total: 3,
    read: 1,
  });
  const ris = citedBibliography(body, references);
  assert.equal((ris.match(/TY  - /g) || []).length, 2);
  assert.equal((ris.match(/^ER  - /gm) || []).length, 2);
  assert.ok(ris.includes('PY  - 2026/10/01'));
  assert.ok(ris.includes('My file'));
  assert.ok(!ris.includes('file_id:') && !ris.includes('Uncited paper'));
});
