import test from 'node:test';
import assert from 'node:assert/strict';
import {
  barsFrom,
  compared,
  studies,
  valueHoldings,
  sourceUrl,
  pct,
} from '../src/lib/finance/market.ts';
const bar = (day, close, time = Date.parse(day + 'T15:00:00Z') / 1000) => ({
  time,
  day,
  close,
  open: null,
  low: null,
  high: null,
  volume: null,
});
test('daily comparisons align on exchange dates and share a baseline', () => {
  const a = [
    bar('2026-11-23', 100),
    bar('2026-11-24', 110),
    bar('2026-11-25', 132),
  ];
  const b = [
    bar('2026-11-24', 50, a[1].time - 18000),
    bar('2026-11-25', 45, a[2].time - 18000),
  ];
  const rows = compared(a, b, '1M');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].base, 0);
  assert.equal(rows[1].base, 20);
  assert.equal(rows[1].peer, -10);
  assert.deepEqual(compared(a, b, '1D'), []);
  assert.deepEqual(compared([bar('2026-11-24', 0)], b, '1M'), []);
  assert.equal(pct(10, 0), null);
});
test('series discard missing closes and keep each exchange-local day once', () => {
  const doc = {
    meta: { exchangeTimezoneName: 'America/New_York' },
    timestamp: [
      Date.UTC(2026, 0, 2, 1) / 1000,
      Date.UTC(2026, 0, 2, 2) / 1000,
      Date.UTC(2026, 0, 3, 2) / 1000,
      Date.UTC(2026, 0, 4, 2) / 1000,
    ],
    indicators: { quote: [{ close: [2, 5, null, 0], volume: [0] }] },
  };
  const bars = barsFrom(doc, '1d');
  assert.deepEqual(
    bars.map((r) => [r.day, r.close, r.volume]),
    [
      ['2026-01-01', 2, 0],
      ['2026-01-03', 0, null],
    ],
  );
  assert.equal(studies(bars, 2)[0].mean, 1);
  assert.equal(studies(bars, 2)[0].upper, 3);
  assert.deepEqual(studies(bars), []);
});
test('portfolio totals use matching currencies and report unpriced holdings', () => {
  const h = (symbol, units, cost, currency) => ({
    kind: 'holding',
    list: 'portfolio',
    symbol,
    units,
    cost,
    currency,
  });
  const q = (symbol, price, currency) => ({ symbol, price, currency });
  assert.deepEqual(
    valueHoldings(
      [h('A', 2, 10, 'USD'), h('B', 3, 5, 'INR'), h('C', 2, 10, 'INR')],
      [q('A', 15, 'USD'), q('B', 6, 'INR'), q('C', 20, 'USD')],
    ),
    [
      ['USD', { cost: 20, value: 30, priced: 1, missing: 0 }],
      ['INR', { cost: 15, value: 18, priced: 1, missing: 1 }],
    ],
  );
  assert.equal(sourceUrl('javascript:alert(1)'), null);
  assert.equal(sourceUrl('https://me:pass@example.org'), null);
});

import { fromFacts, fromYahooFacts } from '../src/lib/finance/statements.ts';
test('SEC statements use disclosed fiscal periods, distinguish millions from EPS and retain missing estimates', () => {
  const record = (start, end, val, form = '10-Q') => ({
    start,
    end,
    val,
    filed: '2026-05-12',
    form,
    fp: form === '10-K' ? 'FY' : 'Q1',
  });
  const values = (unit) => ({ units: unit });
  const doc = {
    facts: {
      'us-gaap': {
        NetIncomeLoss: values({
          USD: [
            record('2025-01-01', '2025-12-31', 3000000, '10-K'),
            record('2026-01-01', '2026-03-31', 1500000),
          ],
        }),
        EarningsPerShareDiluted: values({
          'USD/shares': [record('2026-01-01', '2026-03-31', 1.35)],
        }),
      },
    },
  };
  const annual = fromFacts(doc, false),
    q = fromFacts(doc, true);
  assert.deepEqual(annual.statements[0].periods, ['2025-12-31']);
  assert.deepEqual(q.statements[0].periods, ['2026-03-31']);
  assert.deepEqual(q.statements[0].rows[0].values, ['1.5 USD']);
  assert.deepEqual(annual.reports, [
    {
      quarter: '2026-03-31',
      date: '2026-05-12',
      actual: '1.35 USD',
      estimate: '—',
      surprise: '—',
    },
  ]);
});
test('international statements preserve reporting currency and source periods', () => {
  const result = fromYahooFacts(
    {
      timeseries: {
        result: [
          {
            meta: { type: ['annualTotalRevenue'] },
            annualTotalRevenue: [
              {
                asOfDate: '2026-03-31',
                currencyCode: 'INR',
                reportedValue: { raw: 23500000 },
              },
            ],
          },
        ],
      },
    },
    false,
  );
  assert.deepEqual(result.statements[0], {
    name: 'Income statement',
    periods: ['2026-03-31'],
    rows: [{ label: 'Revenue', values: ['23.5 INR'] }],
  });
});
