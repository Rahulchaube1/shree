'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  compared,
  studies,
  price,
  signed,
  type Instrument,
} from '@/lib/finance/market';
import { momentum } from '@/lib/finance/technicals';
const epoch = (t: number) => t as UTCTimestamp;
export default function PriceChart({
  base,
  peer,
}: {
  base: Instrument;
  peer?: Instrument;
}) {
  const host = useRef<HTMLDivElement>(null),
    [style, setStyle] = useState('Area'),
    [volume, setVolume] = useState(false),
    [sma, setSma] = useState(false),
    [bands, setBands] = useState(false),
    [ema, setEma] = useState(false),
    [oscillator, setOscillator] = useState('None'),
    [index, setIndex] = useState<number | null>(null);
  const lines = useMemo(
    () => (peer ? compared(base.bars, peer.bars, base.range) : []),
    [base, peer],
  );
  const rows = peer ? lines : base.bars,
    last = rows.length - 1,
    position = index == null ? last : Math.min(index, last);
  const canCandle = base.bars.some(
    (b) => b.open != null && b.high != null && b.low != null,
  );
  const canVolume = base.bars.some((b) => b.volume != null && b.volume > 0);
  useEffect(() => {
    setIndex(null);
  }, [base.quote.symbol, base.range, peer?.quote.symbol]);
  useEffect(() => {
    const el = host.current;
    if (!el || !rows.length) return;
    const colors = getComputedStyle(el);
    const chart = createChart(el, {
      height: !peer && oscillator !== 'None' ? 405 : 285,
      width: Math.max(40, el.clientWidth),
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: colors.getPropertyValue('--eq-muted').trim() || '#9b9b9b',
        attributionLogo: true,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: {
          color: colors.getPropertyValue('--eq-line').trim() || '#303034',
        },
      },
      rightPriceScale: { borderVisible: false },
      timeScale: {
        borderVisible: false,
        timeVisible: base.range === '1D' || base.range === '5D',
        secondsVisible: false,
        fixLeftEdge: true,
        fixRightEdge: true,
      },
      handleScroll: {
        mouseWheel: false,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        mouseWheel: false,
        pinch: true,
        axisPressedMouseMove: true,
      },
    });
    const common = { priceLineVisible: false, lastValueVisible: false };
    function line(
      color: string,
      data: { time: number; value: number }[],
      dashed = false,
    ) {
      const s = chart.addSeries(LineSeries, {
        ...common,
        color,
        lineWidth: 2,
        lineStyle: dashed ? LineStyle.Dashed : LineStyle.Solid,
      });
      s.setData(data.map((r) => ({ ...r, time: epoch(r.time) })));
    }
    if (peer) {
      chart.applyOptions({
        localization: { priceFormatter: (v: number) => signed(v) },
      });
      line(
        '#d18b61',
        lines.map((r) => ({ time: r.time, value: r.base })),
      );
      line(
        '#6597df',
        lines.map((r) => ({ time: r.time, value: r.peer })),
      );
    } else {
      chart.applyOptions({
        localization: { priceFormatter: (v: number) => price(v) },
      });
      if (style === 'Candles' && canCandle) {
        const s = chart.addSeries(CandlestickSeries, {
          ...common,
          upColor: '#40a68a',
          downColor: '#d57577',
          wickUpColor: '#40a68a',
          wickDownColor: '#d57577',
          borderVisible: false,
        });
        s.setData(
          base.bars.flatMap((b) =>
            b.open != null && b.low != null && b.high != null
              ? [
                  {
                    time: epoch(b.time),
                    open: b.open,
                    high: b.high,
                    low: b.low,
                    close: b.close,
                  },
                ]
              : [],
          ),
        );
      } else if (style === 'Line')
        line(
          '#d18b61',
          base.bars.map((b) => ({ time: b.time, value: b.close })),
        );
      else {
        const s = chart.addSeries(AreaSeries, {
          ...common,
          lineColor: '#cb8054',
          topColor: 'rgba(206,133,83,.30)',
          bottomColor: 'rgba(206,133,83,.01)',
          lineWidth: 2,
        });
        s.setData(
          base.bars.map((b) => ({ time: epoch(b.time), value: b.close })),
        );
      }
      const indicators = studies(base.bars);
      const m = momentum(base.bars);
      if (ema) line('#d4ac56', m.ema);
      if (oscillator !== 'None') {
        const paneLine = (color: string, points: typeof m.ema) => {
          const s = chart.addSeries(
            LineSeries,
            { ...common, color, lineWidth: 2 },
            1,
          );
          s.setData(points.map((p) => ({ ...p, time: epoch(p.time) })));
        };
        if (oscillator === 'RSI 14') paneLine('#ad93d3', m.rsi);
        else {
          paneLine('#6597df', m.macd);
          paneLine('#d18b61', m.signal);
        }
      }
      if (sma)
        line(
          '#759edf',
          indicators.map((p) => ({ time: p.time, value: p.mean })),
        );
      if (bands) {
        line(
          '#a985c5',
          indicators.map((p) => ({ time: p.time, value: p.upper })),
          true,
        );
        line(
          '#a985c5',
          indicators.map((p) => ({ time: p.time, value: p.lower })),
          true,
        );
      }
      if (volume && canVolume) {
        const s = chart.addSeries(HistogramSeries, {
          ...common,
          priceScaleId: 'volume',
          priceFormat: { type: 'volume' },
          color: '#667e8e80',
        });
        s.priceScale().applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });
        s.setData(
          base.bars.flatMap((b) =>
            b.volume != null ? [{ time: epoch(b.time), value: b.volume }] : [],
          ),
        );
      }
    }
    const byTime = new Map(rows.map((b, i) => [b.time, i]));
    chart.subscribeCrosshairMove((e) => {
      if (typeof e.time === 'number') setIndex(byTime.get(e.time) ?? null);
    });
    chart.timeScale().fitContent();
    const ro = new ResizeObserver(() =>
      chart.applyOptions({ width: Math.max(40, el.clientWidth) }),
    );
    ro.observe(el);
    const observer = new MutationObserver(() => {
      const c = getComputedStyle(el);
      chart.applyOptions({
        layout: { textColor: c.getPropertyValue('--eq-muted').trim() },
        grid: { horzLines: { color: c.getPropertyValue('--eq-line').trim() } },
      });
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => {
      observer.disconnect();
      ro.disconnect();
      chart.remove();
    };
  }, [
    base,
    peer,
    lines,
    rows,
    style,
    sma,
    ema,
    oscillator,
    bands,
    volume,
    canCandle,
    canVolume,
  ]);
  const bar = base.bars[position],
    comparison = lines[position],
    point = rows[position];
  return (
    <div className="f-chart">
      <div className="f-toolbar">
        <label>
          Chart{' '}
          <select
            aria-label="Chart style"
            value={peer ? 'Compare' : style}
            disabled={!!peer}
            onChange={(e) => setStyle(e.target.value)}
          >
            {peer && <option>Compare</option>}
            <option>Area</option>
            <option>Line</option>
            <option disabled={!canCandle}>Candles</option>
          </select>
        </label>
        <button
          disabled={!!peer || !canVolume}
          aria-pressed={volume}
          onClick={() => setVolume(!volume)}
        >
          Volume
        </button>
        <button
          disabled={!!peer || base.bars.length < 20}
          aria-pressed={sma}
          onClick={() => setSma(!sma)}
          title="20-bar simple moving average"
        >
          SMA 20
        </button>
        <button
          disabled={!!peer || base.bars.length < 20}
          aria-pressed={bands}
          onClick={() => setBands(!bands)}
          title="20-bar average plus or minus two standard deviations"
        >
          Bollinger bands
        </button>
        <button
          disabled={!!peer || base.bars.length < 20}
          aria-pressed={ema}
          onClick={() => setEma(!ema)}
        >
          EMA 20
        </button>
        <label>
          Momentum{' '}
          <select
            aria-label="Momentum indicator"
            disabled={!!peer}
            value={oscillator}
            onChange={(e) => setOscillator(e.target.value)}
          >
            <option>None</option>
            <option disabled={base.bars.length < 15}>RSI 14</option>
            <option disabled={base.bars.length < 34}>MACD 12/26/9</option>
          </select>
        </label>
        <button
          disabled={!rows.length}
          onClick={() => {
            const csv = peer
              ? [
                  'UTC,' +
                    base.quote.symbol +
                    ' return (%),' +
                    peer.quote.symbol +
                    ' return (%)',
                  ...lines.map((r) =>
                    [
                      new Date(r.time * 1000).toISOString(),
                      r.base,
                      r.peer,
                    ].join(','),
                  ),
                ]
              : [
                  'UTC,Exchange date,Open,High,Low,Close,Volume',
                  ...base.bars.map((b) =>
                    [
                      new Date(b.time * 1000).toISOString(),
                      b.day,
                      b.open,
                      b.high,
                      b.low,
                      b.close,
                      b.volume,
                    ].join(','),
                  ),
                ];
            const a = document.createElement('a'),
              url = URL.createObjectURL(
                new Blob([csv.join('\r\n')], {
                  type: 'text/csv;charset=utf-8',
                }),
              );
            a.href = url;
            a.download = base.quote.symbol + '-' + base.range + '.csv';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          Export CSV
        </button>
      </div>
      {point && (
        <div className="f-chart-readout">
          <time>
            {base.range === '1D' || base.range === '5D'
              ? new Date(point.time * 1000).toLocaleString(undefined, {
                  timeZone: base.quote.zone,
                  dateStyle: 'short',
                  timeStyle: 'short',
                }) +
                ' ' +
                base.quote.zone
              : point.day}
          </time>
          {peer && comparison ? (
            <>
              <b>
                {base.quote.symbol} {signed(comparison.base)}
              </b>
              <b>
                {peer.quote.symbol} {signed(comparison.peer)}
              </b>
            </>
          ) : (
            bar && (
              <>
                <b>Close {price(bar.close, base.quote.currency)}</b>
                <span>
                  O {price(bar.open)} · H {price(bar.high)} · L {price(bar.low)}
                </span>
              </>
            )
          )}
        </div>
      )}
      {rows.length ? (
        <>
          <div
            className="f-chart-canvas"
            ref={host}
            role="img"
            aria-label={
              peer
                ? 'Chart of percentage returns for ' +
                  base.quote.symbol +
                  ' and ' +
                  peer.quote.symbol
                : 'Historical prices for ' + base.quote.symbol
            }
          />
          <label className="f-slider">
            Inspect history
            <input
              type="range"
              aria-label="Inspect historical price"
              min={0}
              max={last}
              value={Math.max(position, 0)}
              onChange={(e) => setIndex(Number(e.target.value))}
            />
          </label>
        </>
      ) : (
        <p className="f-notice">
          {peer
            ? 'No overlapping observations in this range. Choose a longer period.'
            : 'The provider did not return price history for this period.'}
        </p>
      )}
    </div>
  );
}
