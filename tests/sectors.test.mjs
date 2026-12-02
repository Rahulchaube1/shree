import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({
  resolve(s, c, next) {
    if (
      c.parentURL?.includes('/src/lib/sectors/') &&
      /^\.\.?\/[\w/-]+$/.test(s)
    )
      return next(s + '.ts', c);
    return next(s, c);
  },
});
const { sectors, sectorBySlug, readFields } =
  await import('../src/lib/sectors/catalog.ts');
const { record, result, chart } = await import('../src/lib/sectors/source.ts');
const { csv, citationText } = await import('../src/lib/sectors/types.ts');
const { catalogues } = await import('../src/lib/sectors/catalogues.ts');
const { research } = await import('../src/lib/sectors/research.ts');
const now = Date.parse('2026-12-02T12:00:00Z');
const mode = (slug, id) => sectorBySlug(slug).modes.find((m) => m.id === id);

test('each sector has its own route and distinct tools with usable defaults', () => {
  assert.equal(new Set(sectors.map((s) => s.slug)).size, 24);
  for (const s of sectors) {
    assert.ok(s.modes.length >= 2);
    assert.equal(new Set(s.modes.map((m) => m.id)).size, s.modes.length);
    for (const m of s.modes) {
      const fields = readFields(m, new URLSearchParams(), now);
      assert.deepEqual(
        Object.keys(fields),
        m.fields.map((f) => f.key),
      );
    }
  }
});
test('travel dates, airports, imagery dates and named choices validate at the API boundary', () => {
  const f = mode('travel', 'flights');
  assert.equal(
    readFields(f, new URLSearchParams({ from: 'del' }), now).depart,
    '2026-12-03',
  );
  for (const p of [
    { from: 'DEL', to: 'del' },
    { depart: '2026-02-30' },
    { depart: '2026-12-01' },
    { return: '2026-12-02' },
    { from: 'https://example.org' },
  ])
    assert.throws(() => readFields(f, new URLSearchParams(p), now));
  assert.throws(() =>
    readFields(
      mode('weather', 'satellite'),
      new URLSearchParams({ day: '2027-01-02' }),
      now,
    ),
  );
  assert.throws(() =>
    readFields(
      mode('shopping', 'offers'),
      new URLSearchParams({ shop: 'https://example.org' }),
      now,
    ),
  );
  assert.throws(() =>
    readFields(
      mode('food', 'nutrition'),
      new URLSearchParams({ barcode: 'wrong' }),
      now,
    ),
  );
  assert.throws(() =>
    readFields(
      mode('travel', 'hotels'),
      new URLSearchParams({ arrival: '2026-12-04', leave: '2026-12-04' }),
      now,
    ),
  );
});
test('source records preserve zero observations, disallow invalid links, and keep dated readings distinct', () => {
  const a = record(
    'Provider',
    '<em>Reading</em>',
    'https://example.org',
    { Value: 0, Unknown: null },
    { id: '2023', links: [{ name: 'Untrusted', url: 'javascript:alert(1)' }] },
  );
  const b = record(
    'Provider',
    'Reading',
    'https://example.org',
    { Value: 2 },
    { id: '2024' },
  );
  assert.equal(a.title, 'Reading');
  assert.deepEqual(a.facts, [{ label: 'Value', value: '0' }]);
  assert.deepEqual(a.links, []);
  assert.deepEqual(
    result([a, b, a, record('X', 'X', 'data:text/plain,hello')]).items,
    [a, b],
  );
  const graph = chart('Yield', 'kg/ha', 'Publisher', a.url, [
    { time: '2024', value: 0 },
    { time: '2022', value: null },
    { time: '2023', value: 3 },
  ]);
  assert.deepEqual(graph.points, [
    { time: '2023', value: 3 },
    { time: '2024', value: 0 },
  ]);
});
test('exported comparisons and references preserve field boundaries', () => {
  assert.equal(
    csv([['A, B', 'C"D', '=A1', -1.5]]),
    '"A, B","C""D","\'=A1","-1.5"',
  );
  const p = record(
    'Crossref',
    'A publication',
    'https://doi.org/10.1/test',
    {},
    { citation: { doi: '10.1/test', authors: ['Reader, Alex'], year: '2022' } },
  );
  assert.ok(citationText(p).includes('AU  - Reader, Alex\r\nPY  - 2022'));
  assert.ok(citationText(p).includes('DO  - 10.1/test'));
});
test('retailer prices and availability come from actual variants, including zero, in the retailer currency', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      products: [
        {
          title: 'Board',
          handle: 'board',
          variants: [
            { price: '0.00', available: false },
            { price: '9.10', available: true },
          ],
        },
      ],
    }),
  );
  const {
    items: [p],
  } = await catalogues.offers({ shop: 'pimoroni', q: '' });
  assert.equal(
    p.facts.find((f) => f.label === 'Published price').value,
    'GBP 0.00 – 9.10',
  );
  assert.equal(
    p.facts.find((f) => f.label === 'Availability').value,
    'Available',
  );
});
test('an unlisted medicine or barcode yields an empty search, while a source outage stays distinguishable', async (t) => {
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('', { status: 404 }),
  );
  assert.deepEqual((await research.medicines({ q: 'unknown' })).items, []);
  assert.deepEqual(
    (await catalogues.nutrition({ barcode: '12345678' })).items,
    [],
  );
  mock.mock.mockImplementation(async () => new Response('', { status: 503 }));
  await assert.rejects(research.medicines({ q: 'ibuprofen' }));
});

test('a transient response-body failure retries the original read, and valid empty search results stay empty', async (t) => {
  const { json } = await import('../src/lib/sectors/source.ts');
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () =>
    ++calls === 1
      ? new Response('incomplete JSON')
      : Response.json({ records: [] }),
  );
  assert.deepEqual(await json('https://example.org/data'), { records: [] });
  assert.equal(calls, 2);
});
test('route listings stay attached to the requested date and optional platform fares use the server credential', async (t) => {
  const { places } = await import('../src/lib/sectors/places.ts');
  const keys = ['AMADEUS_CLIENT_ID', 'AMADEUS_CLIENT_SECRET'],
    original = keys.map((k) => process.env[k]);
  for (const k of keys) delete process.env[k];
  t.after(() => {
    for (const [i, k] of keys.entries()) {
      if (original[i] === undefined) delete process.env[k];
      else process.env[k] = original[i];
    }
  });
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    const h = new URL(url).hostname;
    if (h === 'raw.githubusercontent.com')
      return Response.json({
        AAA: {
          iata: 'AAA',
          city: 'A',
          name: 'Airport A',
          lat: 0,
          lon: 1,
          country: 'AA',
        },
        BBB: {
          iata: 'BBB',
          city: 'B',
          name: 'Airport B',
          lat: 2,
          lon: 3,
          country: 'BB',
        },
      });
    if (h === 'www.airportia.com')
      return new Response(
        '<table class="numbers"><tr><td><a class="num" href="/flights/zz1/a/b/">ZZ1</a></td><td>Airline</td><td>Dec 3, 2026</td><td>10:00</td><td>12:00</td></tr></table>',
      );
    if (url.endsWith('/token')) {
      assert.equal(opts.method, 'POST');
      return Response.json({ access_token: 'test-only' });
    }
    assert.equal(h, 'api.amadeus.com');
    assert.equal(opts.headers.Authorization, 'Bearer test-only');
    return Response.json({
      data: [
        {
          id: '1',
          price: { currency: 'EUR', grandTotal: '90.00' },
          itineraries: [
            {
              duration: 'PT2H',
              segments: [
                {
                  carrierCode: 'ZZ',
                  number: '1',
                  departure: { at: '2026-12-03T10:00:00' },
                },
              ],
            },
          ],
        },
      ],
    });
  });
  const v = { from: 'AAA', to: 'BBB', depart: '2026-12-03', return: '' };
  const without = await places.flights(v);
  assert.deepEqual(
    without.items.map((r) => r.source),
    ['Airports directory', 'Airportia'],
  );
  assert.equal(
    (await places.flights({ ...v, depart: '2026-12-04' })).items.length,
    1,
  );
  process.env.AMADEUS_CLIENT_ID = 'test-id';
  process.env.AMADEUS_CLIENT_SECRET = 'test-secret';
  const withFare = await places.flights(v),
    offer = withFare.items.find((r) => r.source === 'Amadeus');
  assert.equal(offer.facts.find((f) => f.label === 'Total').value, 'EUR 90.00');
});

test('asking about a sector record makes its original URL the first source read by the citation flow', async () => {
  const { quotationLinks } = await import('../src/lib/answerEvidence.ts');
  const { recordQuestion } = await import('../src/lib/sectors/types.ts');
  const item = record(
    'MedlinePlus',
    'Asthma',
    'https://medlineplus.gov/asthma.html',
    { Reference: 'https://www.nlm.nih.gov/' },
  );
  assert.equal(quotationLinks(recordQuestion(item))[0], item.url);
});
