import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completedSessions,
  releaseRecord,
  agencies,
  macroRecord,
  alignedYears,
  filingRecord,
  matchClose,
  overnightRecord,
  priceRisk,
  allocation,
} from '../src/lib/finance/insights.ts';
import {
  verifyAnswerClaims,
  classifySourceTrust,
} from '../src/lib/trustScore.ts';

const now = '2026-12-02T16:00:00Z';
test('a publisher check requires its own dated release and website', () => {
  const url = 'https://www.sebi.gov.in/legal/circulars/dec-2026/notice.html';
  const actual = releaseRecord(
    'sebi',
    'Notice',
    url,
    '02 Dec, 2026 +0530',
    now,
  );
  assert.equal(actual.date, '2026-12-02');
  assert.deepEqual(
    actual.receipt.sources.map((s) => s.url),
    [url, agencies.sebi.feed],
  );
  for (const other of [
    'https://another.example/legal/notice',
    'https://www.sebi.gov.in/other/notice',
    'http://www.sebi.gov.in/legal/notice',
  ])
    assert.equal(
      releaseRecord('sebi', 'Notice', other, '2026-12-02', now),
      null,
    );
  for (const invalid of ['unknown', '31 Feb, 2026 +0530', '03 Dec, 2026 +0530'])
    assert.equal(releaseRecord('sebi', 'Notice', url, invalid, now), null);
});
test('EDGAR requires a matched issuer, form, accession and filed document', () => {
  const args = [
    '0000320193',
    320193,
    '10-K',
    '0000320193-26-000100',
    'aapl-20260926.htm',
    '2026-10-30',
    'Annual report',
    now,
  ];
  const row = filingRecord(...args);
  assert.match(row.url, /Archives\/edgar\/data\/320193\//);
  assert.equal(row.receipt.period, '2026-10-30');
  for (const [i, x] of [
    [1, 320194],
    [4, '../other.htm'],
    [5, '2026-12-10'],
    [3, 'missing'],
  ]) {
    const changed = args.slice();
    changed[i] = x;
    assert.equal(filingRecord(...changed), null);
  }
});
test('WDI identity, zero, vintage and common comparison year are preserved', () => {
  const id = 'NY.GDP.MKTP.KD.ZG',
    row = (country, date, value) => ({
      indicator: { id },
      countryiso3code: country,
      date,
      value,
    }),
    meta = { sourceid: '2', lastupdated: '2026-11-11' };
  const a = macroRecord(
    [
      meta,
      [
        row('IND', '2025', 7),
        row('IND', '2024', 0),
        row('USA', '2023', 9),
        row('IND', '2023', null),
      ],
    ],
    'IND',
    id,
    now,
  );
  const b = macroRecord(
    [meta, [row('USA', '2024', 2), row('USA', '2023', 1)]],
    'USA',
    id,
    now,
  );
  assert.equal(a.points.length, 2);
  assert.equal(a.revised, '2026-11-11');
  assert.deepEqual(alignedYears(a, b), [{ year: 2024, value: 0, peer: 2 }]);
  assert.equal(
    macroRecord([{ sourceid: '1' }, [row('IND', '2024', 1)]], 'IND', id, now),
    null,
  );
  assert.equal(
    macroRecord([meta, [row('USA', '2024', 1)]], 'IND', id, now),
    null,
  );
});
test('close checks compare the latest eligible date for the exact series, including negative results', () => {
  const bars = [
    { day: '2026-11-30', close: 110.01 },
    { day: '2026-12-01', close: 111.2509 },
  ];
  const csv =
    'observation_date,NASDAQCOM\n2026-11-30,110.010\n2026-12-01,111.250\n2026-12-02,115';
  const run = (v, at = now) => matchClose('^IXIC', bars, v, '2026-12-01', at);
  assert.equal(run(csv).day, '2026-12-01');
  assert.equal(run(csv).receipt.sources.length, 2);
  assert.equal(run(csv.replace('111.250', '111.26')), null);
  assert.equal(run(csv.replace('NASDAQCOM', 'SP500')), null);
  assert.equal(run(csv, '2026-12-20'), null);
});
test('NY Fed cross-check requires the same rate on the same effective date', () => {
  const n = {
    refRates: [
      {
        type: 'EFFR',
        effectiveDate: '2026-12-01',
        percentRate: 3.89,
        volumeInBillions: 100,
      },
    ],
  };
  assert.equal(
    overnightRecord(n, 'observation_date,DFF\n2026-12-01,3.89', now).receipt
      .label,
    'Rate cross-checked',
  );
  for (const data of [
    '',
    'observation_date,DFF\n2026-11-30,3.89',
    'observation_date,DFF\n2026-12-01,3.88',
  ])
    assert.equal(overnightRecord(n, data, now).receipt, null);
});
test('drawdown uses a preceding peak and annualized volatility needs daily observations', () => {
  const b = {
    range: '1M',
    quote: { kind: 'EQUITY' },
    bars: [100, 120, 90, 80, 100].map((close, i) => ({
      close,
      day: '2026-11-0' + (i + 1),
    })),
  };
  const risk = priceRisk(b);
  assert.ok(Math.abs(risk.drawdown + 100 / 3) < 1e-8);
  assert.equal(risk.peak, '2026-11-02');
  assert.equal(risk.trough, '2026-11-04');
  assert.equal(risk.volatility, null);
  const flat = {
    ...b,
    bars: Array.from({ length: 21 }, () => ({ close: 100, day: '2026-11-01' })),
  };
  assert.equal(priceRisk(flat).volatility, 0);
  assert.equal(priceRisk({ ...flat, range: '1D' }).volatility, null);
});
test('holding exposures use the priced portion of each currency and preserve missing daily moves', () => {
  const h = (symbol, currency, units) => ({ symbol, currency, units, cost: 5 }),
    q = (symbol, currency, price, previous) => ({
      symbol,
      currency,
      price,
      previous,
    });
  const r = allocation(
    [h('A', 'USD', 3), h('B', 'USD', 1), h('I', 'INR', 2), h('X', 'INR', 5)],
    [
      q('A', 'USD', 10, 9),
      q('B', 'USD', 10, null),
      q('I', 'INR', 200, 195),
      q('X', 'USD', 20, 19),
    ],
  );
  assert.equal(r.length, 3);
  assert.equal(r.find((x) => x.symbol === 'A').weight, 75);
  assert.equal(r.find((x) => x.symbol === 'A').day, 3);
  assert.equal(r.find((x) => x.symbol === 'I').weight, 100);
  assert.equal(r.find((x) => x.symbol === 'B').day, null);
});
test('shared words can surface opposing excerpts without giving a verification mark', () => {
  const text =
    'The regulator approved the proposed acquisition of the company this October [1].';
  const result = verifyAnswerClaims(text, [
    {
      content:
        'The regulator never approved the proposed acquisition of the company this October.',
      metadata: { url: 'https://example.org/news', title: 'Record' },
    },
  ]);
  assert.equal(result.claims[0].status, 'matched');
  assert.equal(result.claims[0].receipt, undefined);
  assert.equal(
    classifySourceTrust('https://github.com/example').tier,
    'community',
  );
});
test('an earlier corroborated rate stays attached to its own date', () => {
  const ny = {
    refRates: [
      { type: 'EFFR', effectiveDate: '2026-12-01', percentRate: 3.89 },
      { type: 'EFFR', effectiveDate: '2026-11-30', percentRate: 3.89 },
    ],
  };
  const fred = 'observation_date,DFF\n2026-11-30,3.89';
  const pending = overnightRecord(ny, fred, now);
  assert.equal(pending.receipt, null);
  assert.equal(pending.priorCheck.receipt.period, '2026-11-30');
  const disagree = overnightRecord(ny, fred + '\n2026-12-01,4.02', now);
  assert.equal(disagree.receipt, null);
  assert.equal(disagree.priorCheck, null);
});

test('sector comparisons exclude a partial session and honor the exchange close', () => {
  const bars = [{ day: '2026-12-01' }, { day: '2026-12-02' }],
    end = Date.parse('2026-12-02T21:00:00Z') / 1000;
  assert.equal(
    completedSessions(
      bars,
      end,
      'America/New_York',
      Date.parse('2026-12-02T19:00:00Z'),
    ).length,
    1,
  );
  assert.equal(
    completedSessions(
      bars,
      end,
      'America/New_York',
      Date.parse('2026-12-02T21:01:00Z'),
    ).length,
    2,
  );
  assert.equal(
    completedSessions(
      bars,
      null,
      'America/New_York',
      Date.parse('2026-12-02T19:00:00Z'),
    ).length,
    1,
  );
});
