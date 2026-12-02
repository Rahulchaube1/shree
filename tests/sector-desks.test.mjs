import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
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
const { desks } = await import('../src/lib/sectors/desks.ts');
const { sectors, readFields } = await import('../src/lib/sectors/catalog.ts');
const { record } = await import('../src/lib/sectors/source.ts');
const { fingerprint, checkRecord } =
  await import('../src/lib/sectors/provenance.ts');
const { publicRecords } = await import('../src/lib/sectors/public-records.ts');
const { publisherFeeds } =
  await import('../src/lib/sectors/publisher-feeds.ts');
const { monthlyPayment } = await import('../src/lib/sectors/mortgage.ts');

test('all sector desks expose their own working routes, valid research shortcuts and distinct artwork', async () => {
  const pictures = new Set();
  for (const s of sectors) {
    const desk = desks[s.slug];
    assert.ok(s.modes.some((m) => m.id === desk.feature.id));
    for (const id of desk.companions)
      assert.ok(s.modes.some((m) => m.id === id));
    for (const shortcut of desk.shortcuts) {
      const parsed = readFields(
        desk.feature,
        new URLSearchParams(shortcut.values),
      );
      for (const [k, v] of Object.entries(shortcut.values))
        assert.equal(parsed[k], v);
    }
    for (const type of ['icon', 'scene']) {
      const data = await readFile(
        new URL(
          '../public/brand/qknows/sectors/' + s.slug + '-' + type + '.webp',
          import.meta.url,
        ),
      );
      assert.equal(data.subarray(8, 12).toString(), 'WEBP');
      pictures.add(createHash('sha256').update(data).digest('hex'));
    }
  }
  assert.equal(pictures.size, 48);
});
test('a source receipt compares the supplied snapshot with a fresh record and rejects altered, absent and stale results', () => {
  const p = record(
    'Agency',
    'Rate',
    'https://example.com/report',
    { Rate: '5.10', Unit: '%' },
    { id: 'r1', date: '2026-11-01' },
  );
  const snapshot = fingerprint(p);
  assert.equal(
    checkRecord({ items: [{ ...p }] }, p.id, snapshot).status,
    'matched',
  );
  for (const edit of [
    { facts: [{ label: 'Rate', value: '5.20' }] },
    { date: '2026-11-02' },
    { source: 'Another publisher' },
    { description: 'Revised' },
    { url: 'https://example.com/changed' },
    { title: 'Other' },
  ])
    assert.equal(
      checkRecord({ items: [{ ...p, ...edit }] }, p.id, snapshot).status,
      'changed',
    );
  assert.equal(checkRecord({ items: [] }, p.id, snapshot).status, 'missing');
  assert.equal(
    checkRecord({ items: [p], stale: true }, p.id, snapshot).status,
    'unavailable',
  );
});
test('FDA recalls use supported sort syntax and keep risk, lot and report date attached to the named notice', async (t) => {
  let url;
  t.mock.method(globalThis, 'fetch', async (u) => {
    url = new URL(u);
    return Response.json({
      results: [
        {
          recall_number: 'F-12',
          report_date: '20261130',
          recall_initiation_date: '20261101',
          classification: 'Class I',
          recalling_firm: 'Test firm',
          product_description: 'Milk, lot A',
          code_info: 'A',
          reason_for_recall: 'Declared product recall',
          status: 'Ongoing',
        },
      ],
    });
  });
  const result = await publicRecords['food-recalls']({
      risk: 'Class I',
      q: 'milk',
    }),
    p = result.items[0];
  assert.equal(url.searchParams.get('sort'), 'report_date:desc');
  assert.match(url.searchParams.get('search'), /classification:"Class I"/);
  assert.equal(p.date, '2026-11-30');
  assert.equal(
    p.facts.find((f) => f.label === 'Affected lot codes').value,
    'A',
  );
  assert.match(new URL(p.url).searchParams.get('search'), /F-12/);
});
test('corrections link only the affected DOI with the requested relationship', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      message: {
        items: [
          {
            DOI: '10.123/a',
            title: ['Correction'],
            publisher: 'Journal',
            'update-to': [
              {
                type: 'correction',
                label: 'Correction',
                DOI: '10.123/b',
                source: 'publisher',
                updated: { 'date-time': '2026-11-04T00:00:00Z' },
              },
              { type: 'retraction', DOI: '10.123/c' },
            ],
          },
        ],
      },
    }),
  );
  const { items } = await publisherFeeds['publication-updates']({
    kind: 'correction',
    q: '',
  });
  assert.equal(items.length, 1);
  assert.equal(items[0].date, '2026-11-04');
  assert.equal(items[0].links[0].url, 'https://doi.org/10.123/b');
});
test('the mortgage estimate handles zero interest and validates inputs', () => {
  assert.equal(monthlyPayment(120000, 0, 10), 1000);
  assert.equal(monthlyPayment(250000, 6, 30).toFixed(2), '1498.88');
  for (const a of [
    [NaN, 4, 10],
    [1, -1, 2],
    [0, 3, 10],
    [20, 2, 0],
    [20, 5, 100],
  ])
    assert.equal(monthlyPayment(...a), null);
});
test('package lookup only accepts a package name and preserves yanked release files', async (t) => {
  assert.throws(() =>
    readFields(
      desks.developer.feature,
      new URLSearchParams({ package: '../example' }),
    ),
  );
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      info: { name: 'demo' },
      releases: {
        '1.0': [
          {
            filename: 'demo.whl',
            upload_time_iso_8601: '2026-09-01T12:00:00Z',
            requires_python: '>=3.12',
            packagetype: 'bdist_wheel',
            yanked: true,
            digests: { sha256: 'abc' },
          },
        ],
      },
    }),
  );
  const { items } = await publisherFeeds['python-packages']({
    package: 'demo',
  });
  assert.equal(items[0].date, '2026-09-01T12:00:00Z');
  assert.equal(
    items[0].facts.find((f) => f.label === 'Yanked').value,
    'All files yanked',
  );
  assert.equal(
    items[0].facts.find((f) => f.label === 'Python requirement').value,
    '>=3.12',
  );
});

test('a general vehicle model resolves to the official models with matching complaint records', async (t) => {
  t.mock.method(globalThis, 'fetch', async (u) => {
    const url = new URL(u);
    if (url.pathname.includes('products/vehicle/models'))
      return Response.json({
        results: [
          { model: 'CIVIC SEDAN' },
          { model: 'CIVIC HATCHBACK' },
          { model: 'ACCORD' },
        ],
      });
    const m = url.searchParams.get('model');
    if (m === 'Civic') return new Response('', { status: 400 });
    return Response.json({
      results: [
        {
          odiNumber: m === 'CIVIC SEDAN' ? 102 : 111,
          components: 'Steering',
          dateComplaintFiled: '11/30/2026',
          products: [{ productModel: m }],
        },
      ],
    });
  });
  const d = await publicRecords['owner-reports']({
    make: 'Honda',
    model: 'Civic',
    year: '2023',
  });
  assert.equal(d.items.length, 2);
  assert.match(d.notice, /CIVIC SEDAN/);
  assert.ok(d.items.every((p) => new URL(p.url).searchParams.get('odinumber')));
});
