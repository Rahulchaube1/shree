import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ema, momentum, simulate } from '../src/lib/finance/technicals.ts';
import { equityValue } from '../src/lib/finance/valuation.ts';
import {
  conversion,
  payoff,
  workstationSymbol,
} from '../src/lib/finance/world.ts';
import { passages } from '../src/lib/uploads/retrieve.ts';
const make = (closes) =>
  closes.map((close, i) => ({
    time: i,
    day: String(i),
    open: close,
    high: close,
    low: close,
    close,
    volume: null,
  }));
test('DCF discounts explicit equity cash flows and rejects undefined perpetual growth', () => {
  assert.ok(Math.abs(equityValue(100, 10, 0, 10, 0, 5).perShare - 100) < 1e-10);
  assert.equal(equityValue(100, 10, 5, 2, 2, 5), null);
  assert.equal(equityValue(100, 0, 5, 10, 2, 5), null);
});
test('advanced charts preserve the exchange identity of listed instruments', () => {
  assert.equal(workstationSymbol('0700.HK', 'Hong Kong', 'EQUITY'), 'HKEX:700');
  assert.equal(workstationSymbol('BRK-B', 'NYSE', 'EQUITY'), 'NYSE:BRK.B');
  assert.equal(workstationSymbol('INR=X', 'CCY', 'CURRENCY'), 'FX:USDINR');
  assert.equal(workstationSymbol('FAKE', 'Unknown', 'EQUITY'), null);
});
test('ECB cross rates are reciprocal and missing currencies stay missing', () => {
  const d = { rates: { EUR: 1, USD: 1.25, GBP: 0.85 } };
  assert.equal(conversion(d, 'GBP', 'USD'), 1.25 / 0.85);
  assert.equal(conversion(d, 'USD', 'USD'), 1);
  assert.equal(conversion(d, 'INR', 'USD'), null);
});
test('call and put payoff factors in the premium and the actual unit count', () => {
  assert.equal(payoff('call', 105, 100, 5, 100), 0);
  assert.equal(payoff('put', 80, 100, 5, 100), 1500);
  assert.equal(payoff('put', 120, 100, 5, 100), -500);
});
test('indicators wait for complete warm-up windows and handle a flat market', () => {
  const bars = make(Array(46).fill(100)),
    m = momentum(bars);
  assert.equal(m.rsi[0].time, 14);
  assert.equal(m.rsi.at(-1).value, 50);
  assert.equal(m.macd[0].time, 25);
  assert.deepEqual(m.signal[0], { time: 33, value: 0 });
  assert.deepEqual(ema([{ time: 0, value: 1 }], 2), []);
  assert.equal(momentum(make(bars.map((_, i) => i + 1))).rsi.at(-1).value, 100);
});
test('strategy signals use only prior closes, pays fees and liquidates', () => {
  const bars = make([10, 20, 22, 11]);
  bars[2].open = 21;
  bars[3].open = 23;
  const r = simulate(bars, 1, 2, 100);
  assert.deepEqual(r.triggers, [
    { day: '2', side: 'Buy', price: 21 },
    { day: '3', side: 'Liquidate at close', price: 11 },
  ]);
  assert.ok(
    Math.abs(r.returnPct - 100 * ((11 * 0.99) / (21 * 1.01) - 1)) < 1e-9,
  );
  assert.equal(r.exposure, 100);
  assert.equal(r.drawdown < 0, true);
  assert.equal(simulate(make([1, 2]), 1, 2, 0), null);
  bars[2].open = null;
  assert.equal(simulate(bars, 1, 2, 0), null);
});
test('document passages retrieve a relevant file even when it is late in a folder', () => {
  const files = Array.from({ length: 30 }, (_, i) => ({
    id: String(i),
    name: 'folder/entry' + i + '.txt',
    chunks: [
      {
        content:
          i === 28
            ? 'The dispatch code is MARIGOLD-742.'
            : 'Other information.',
      },
    ],
  }));
  assert.equal(
    passages(files, ['Find the dispatch code'], 4)[0].metadata.fileId,
    '28',
  );
});
