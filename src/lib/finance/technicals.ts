import type { Bar } from './market';
type Point = { time: number; value: number };
export function ema(points: Point[], period: number): Point[] {
  if (!Number.isInteger(period) || period < 1 || points.length < period)
    return [];
  let last = points.slice(0, period).reduce((a, p) => a + p.value, 0) / period;
  const out = [{ time: points[period - 1].time, value: last }];
  for (let i = period; i < points.length; i++) {
    last += ((points[i].value - last) * 2) / (period + 1);
    out.push({ time: points[i].time, value: last });
  }
  return out;
}
export function momentum(bars: Bar[]) {
  const closes = bars.map((b) => ({ time: b.time, value: b.close }));
  const slow = ema(closes, 26),
    fast = ema(closes, 12),
    macd = slow.map((p, i) => ({
      time: p.time,
      value: fast[i + 14].value - p.value,
    })),
    signal = ema(macd, 9);
  const rsi: Point[] = [];
  let gains = 0,
    loss = 0;
  for (let i = 1; i < bars.length; i++) {
    const d = bars[i].close - bars[i - 1].close,
      up = Math.max(0, d),
      down = Math.max(0, -d);
    if (i <= 14) {
      gains += up / 14;
      loss += down / 14;
    } else {
      gains = (gains * 13 + up) / 14;
      loss = (loss * 13 + down) / 14;
    }
    if (i >= 14)
      rsi.push({
        time: bars[i].time,
        value:
          loss === 0
            ? gains === 0
              ? 50
              : 100
            : 100 - 100 / (1 + gains / loss),
      });
  }
  return { ema: ema(closes, 20), macd, signal, rsi };
}
export function simulate(bars: Bar[], fast: number, slow: number, bps: number) {
  if (
    !Number.isInteger(fast) ||
    !Number.isInteger(slow) ||
    fast < 1 ||
    fast >= slow ||
    !Number.isFinite(bps) ||
    bps < 0 ||
    bps >= 10000 ||
    bars.length <= slow
  )
    return null;
  const fee = bps / 10000;
  let cash = 1,
    units = 0,
    trades = 0,
    exposed = 0,
    peak = 1,
    drawdown = 0,
    buyHold = 0;
  const curve: { day: string; value: number }[] = [],
    triggers: { day: string; side: string; price: number }[] = [];
  let fastSum = bars.slice(slow - fast, slow).reduce((a, b) => a + b.close, 0),
    slowSum = bars.slice(0, slow).reduce((a, b) => a + b.close, 0);
  const start = bars[slow];
  if (
    bars.some((b) => b.close <= 0 || !Number.isFinite(b.close)) ||
    bars
      .slice(slow)
      .some((b) => b.open == null || !Number.isFinite(b.open) || b.open <= 0)
  )
    return null;
  for (let i = slow; i < bars.length; i++) {
    const b = bars[i],
      open = b.open!;
    const long = fastSum / fast > slowSum / slow;
    if (long && !units) {
      units = cash / (open * (1 + fee));
      cash = 0;
      trades++;
      triggers.push({ day: b.day, side: 'Buy', price: open });
    }
    if (!long && units) {
      cash = units * open * (1 - fee);
      units = 0;
      triggers.push({ day: b.day, side: 'Sell', price: open });
    }
    if (units) exposed++;
    const last = i === bars.length - 1;
    const value = cash + units * b.close * (last ? 1 - fee : 1);
    peak = Math.max(peak, value);
    drawdown = Math.min(drawdown, value / peak - 1);
    curve.push({ day: b.day, value: (value - 1) * 100 });
    if (last && units)
      triggers.push({ day: b.day, side: 'Liquidate at close', price: b.close });
    fastSum += b.close - bars[i - fast].close;
    slowSum += b.close - bars[i - slow].close;
    buyHold = ((b.close * (1 - fee)) / (start.open! * (1 + fee)) - 1) * 100;
  }
  return {
    curve,
    returnPct: curve.at(-1)!.value,
    buyHold,
    drawdown: drawdown * 100,
    trades,
    exposure: (exposed / curve.length) * 100,
    start: start.day,
    end: bars.at(-1)!.day,
    triggers,
  };
}
