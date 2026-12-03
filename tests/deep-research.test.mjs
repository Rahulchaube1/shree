import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({
  resolve(s, c, next) {
    return next(
      c.parentURL?.includes('/src/lib/') && /^(?:\.\.?\/)+[\w/-]+$/.test(s)
        ? s + '.ts'
        : s,
      c,
    );
  },
});
const { runDeepResearch } =
  await import('../src/lib/agents/search/deepResearch.ts');
const { researchDocuments } =
  await import('../src/lib/agents/search/documentResearch.ts');
const { writerBrief, reportMarkdown, sourceOnlyReport } =
  await import('../src/lib/deepReport.ts');
const { researchDecisions } =
  await import('../src/lib/agents/search/researchDecisions.ts');
const open = { period: 'any', domains: [] };
const scopes = [
  'heat pumps in homes',
  'heat pumps field measurements',
  'heat pumps cold limitation',
];
const original =
  'Measured heat pump performance varied with the outdoor temperature and the flow temperature in the monitored homes.';
const now = () => new Date('2026-12-03T08:00:00Z');
const pause = () => new Promise((r) => setTimeout(r, 8));

test('parallel researchers read original pages before replanning, share work and reject ungrounded quotes', async () => {
  const events = [],
    requested = [],
    pages = [],
    reviews = [];
  let active = 0,
    peak = 0;
  const { sources, run } = await runDeepResearch(
    'How do heat pumps perform?',
    ['web'],
    open,
    {
      now,
      step() {},
      update: (r) => events.push(r),
      decide: async (stage, ctx) => {
        if (stage === 'plan') return { queries: scopes };
        assert.ok(ctx.evidence[0].text.includes('heat pump'));
        reviews.push(ctx.role);
        return {
          source: 1,
          quote:
            'A fabricated statement presented by a model must never be accepted.',
          nextQuery:
            ctx.role === 'Primary evidence'
              ? 'heat pumps seasonal measurement follow up'
              : null,
        };
      },
      search: async (q) => {
        requested.push(q);
        active++;
        peak = Math.max(peak, active);
        await pause();
        active--;
        const key = scopes.indexOf(q);
        return [
          {
            title: 'Heat pump monitoring',
            url: 'https://evidence.example/shared',
            content: original,
          },
          {
            title: 'Heat pump measurements',
            url: 'https://results.example/' + key,
            content: original,
          },
        ];
      },
      read: async (url) => {
        pages.push(url);
        return { title: 'Heat pump field records', body: original };
      },
    },
  );
  assert.ok(peak >= 2 && peak <= 4);
  assert.equal(run.plan, 'model');
  assert.equal(run.phase, 'ready');
  assert.equal(reviews.length, 3);
  assert.equal(run.searches, requested.length);
  assert.equal(run.searches, 6);
  assert.deepEqual(
    new Set(requested),
    new Set([...scopes, 'heat pumps seasonal measurement follow up']),
  );
  assert.equal(pages.filter((url) => url.endsWith('/shared')).length, 1);
  assert.equal(run.pagesRead, new Set(pages).size);
  assert.equal(
    new Set(sources.map((s) => s.metadata.url)).size,
    sources.length,
  );
  assert.ok(events.some((e) => e.phase === 'planning' && e.tasks.length === 0));
  assert.ok(
    events.some(
      (e) => e.tasks.filter((t) => t.status === 'searching').length >= 2,
    ),
  );
  assert.ok(
    run.tasks.every(
      (t) =>
        t.status === 'done' &&
        t.excerpt.original &&
        original.includes(t.excerpt.text),
    ),
  );
  const brief = writerBrief(run, sources);
  assert.ok(
    brief.tasks.every(
      (t) => t.passage.index > 0 && t.references.includes(t.passage.index),
    ),
  );
  assert.match(sourceOnlyReport(brief), /writing model was unavailable/);
});

test('pinned URLs are read only inside the selected scope and fixed date window', async () => {
  const calls = [];
  const { run, sources } = await runDeepResearch(
    'Compare https://inside.example/heat and https://outside.example/heat',
    ['web'],
    { domains: ['inside.example'], period: 'week' },
    {
      now,
      step() {},
      update() {},
      search: async () =>
        assert.fail('a pinned source should not trigger web search'),
      read: async (url) => {
        calls.push(url);
        return {
          body: original,
          title: 'Measurements',
          publishedAt: '2026-12-02',
        };
      },
      decide: async () => ({
        nextQuery: 'search elsewhere',
        quote: original,
        source: 1,
      }),
    },
  );
  assert.deepEqual(calls, ['https://inside.example/heat']);
  assert.equal(run.searches, 0);
  assert.equal(run.pagesRead, 1);
  assert.deepEqual(
    sources.map((s) => s.metadata.url),
    calls,
  );
  assert.ok(run.tasks.some((t) => t.status === 'empty'));
  assert.ok(run.gaps.some((g) => g.includes('outside.example')));
});

test('network and model outages leave explicit gaps and no synthetic report evidence', async () => {
  const { run, sources } = await runDeepResearch(
    'What are the outcomes of field trials?',
    ['news'],
    open,
    {
      now,
      step() {},
      update() {},
      decide: async () => {
        throw Error('unavailable');
      },
      search: async () => {
        throw Error('offline');
      },
      read: async () => assert.fail(),
    },
  );
  assert.equal(run.plan, 'guided');
  assert.equal(run.phase, 'ready');
  assert.equal(run.pagesRead, 0);
  assert.deepEqual(sources, []);
  assert.equal(run.tasks.length, 3);
  assert.ok(run.tasks.every((t) => t.status === 'empty' && !t.excerpt));
  assert.ok(run.searches >= 3);
  assert.ok(run.gaps.length >= 3);
});

test('private document assignments retain citation indices and export readable records without file handles', async () => {
  const files = ['summer', 'winter'].map((id, i) => ({
    id,
    name: id + '.txt',
    chunks: [
      { content: id + ' ' + original },
      {
        content:
          'Report ' +
          i +
          ' discusses long-term measurements and the reliability of the monitoring equipment in this trial.',
      },
    ],
  }));
  let reviews = 0;
  const { run, sources } = await researchDocuments(
    'Compare both records',
    files,
    async (stage, ctx) => {
      reviews++;
      assert.equal(ctx.allowFollowUp, false);
      return {
        source: 1,
        quote: ctx.evidence[0].text,
        nextQuery: 'disallowed external search',
      };
    },
    () => {},
  );
  assert.equal(reviews, 2);
  assert.equal(run.plan, 'documents');
  assert.equal(run.searches, 0);
  assert.equal(run.pagesRead, 2);
  const brief = writerBrief(run, sources);
  assert.equal(brief.documents, true);
  for (const t of brief.tasks)
    assert.ok(sources[t.passage.index - 1].content.includes(t.passage.text));
  const output = reportMarkdown(
    'How did the trials differ?',
    '<think>private reasoning</think>The results [1].',
    run,
    sources,
  );
  assert.match(output, /2 documents read/);
  assert.match(output, /\(cited\)/);
  assert.match(output, /\(consulted\)/);
  assert.doesNotMatch(output, /file_id:|private reasoning/);
});

test('research decisions use the selected model and degrade cleanly when a response is unusable', async () => {
  let called = 0;
  const decide = researchDecisions({
    generateText: async (input) => {
      called++;
      assert.ok(input.signal instanceof AbortSignal);
      assert.match(input.messages[0].content, /Qknows research team/);
      if (called === 1) return { content: JSON.stringify({ queries: scopes }) };
      if (called === 2) return { content: 'This is not JSON.' };
      throw Error('provider offline');
    },
  });
  assert.deepEqual(await decide('plan', {}), { queries: scopes });
  assert.equal(await decide('review', {}), undefined);
  assert.equal(await decide('review', {}), undefined);
  assert.equal(await decide('review', {}), undefined);
  assert.equal(called, 3);
});

test('a slow automatic writer yields to the next eligible model before output, and preserves a started stream', async () => {
  const { createServer } = await import('node:http');
  const { streamQknowAnswer } = await import('../src/lib/qknowAi.ts');
  const calls = [];
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const b of req) chunks.push(b);
    const { model } = JSON.parse(Buffer.concat(chunks).toString());
    calls.push(model);
    if (model === 'silent') return;
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const write = (v) =>
      res.write(
        'data: ' +
          JSON.stringify({ choices: [{ delta: { content: v } }] }) +
          '\n\n',
      );
    write(model);
    if (model === 'began') await new Promise((r) => setTimeout(r, 85));
    write(' done');
    res.end('data: [DONE]\n\n');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    for (const primary of ['silent', 'began']) {
      const names = [];
      for await (const part of streamQknowAnswer(
        [{ role: 'user', content: 'test' }],
        {
          endpoint: 'http://127.0.0.1:' + server.address().port,
          model: primary,
          alternatives: ['backup'],
          token: 'test-only',
        },
        AbortSignal.timeout(3000),
        60,
      ))
        names.push(part);
      assert.equal(
        names.join(''),
        (primary === 'silent' ? 'backup' : 'began') + ' done',
      );
    }
    assert.deepEqual(calls, ['silent', 'backup', 'began']);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});

test('comparison searches preserve the requested sector before ranking an official or academic site', async () => {
  const question =
    'Compare solar power and wind power for electricity generation.';
  const wrong = 'https://arxiv.org/abs/ion-test';
  const right = 'https://energy.example/generation';
  const correct =
    'Wind and solar power both supply electricity to the grid, and their measured generation varies with the time and location.';
  const visited = [],
    queries = [];
  const result = await runDeepResearch(question, ['web'], open, {
    now,
    step() {},
    update() {},
    search: async (q) => {
      queries.push(q);
      return [
        {
          title: 'Solar-wind energetic ion power laws',
          url: wrong,
          content:
            'Our study of the solar wind models the generation of energetic ions and power laws in space.',
        },
        {
          title: 'Electricity generation statistics for solar and wind power',
          url: right,
          content: correct,
        },
      ];
    },
    read: async (url) => {
      visited.push(url);
      return { title: 'Electricity generation', body: correct };
    },
  });
  assert.deepEqual(visited, [right]);
  assert.deepEqual(
    result.sources.map((s) => s.metadata.url),
    [right],
  );
  assert.ok(
    queries.some(
      (q) =>
        q.includes('electricity generation') && q.includes('original data'),
    ),
  );
  const brief = writerBrief(result.run, result.sources);
  brief.tasks.push({
    title: 'Uncited background',
    question,
    passage: null,
    additional: [],
    references: [15, 16],
  });
  assert.doesNotMatch(sourceOnlyReport(brief), /\[15\]|\[16\]/);
});
