'use client';
import { useState } from 'react';
import type { Series } from '@/lib/sectors/types';
export default function Chart({
  series: s,
  forecast = false,
}: {
  series: Series;
  forecast?: boolean;
}) {
  const p = s.points,
    [selected, select] = useState<number | null>(null),
    [count, range] = useState('All');
  if (!p.length) return null;
  const points = count === 'All' ? p : p.slice(-Number(count)),
    n = points.length;
  const val = points.map((o) => o.value),
    min = Math.min(...val),
    max = Math.max(...val),
    avg = val.reduce((sum, v) => sum + v, 0) / n,
    w = 720,
    h = 148;
  const times = points.map((point) => Date.parse(point.time)),
    t0 = times[0],
    span = times[n - 1] - t0;
  const getX = (i: number) =>
      span > 0 ? 4 + ((times[i] - t0) / span) * (w - 8) : w / 2,
    getY = (v: number) =>
      max === min ? h / 2 : 8 + ((max - v) / (max - min)) * (h - 16);
  const i = Math.max(0, Math.min(n - 1, selected ?? (forecast ? 0 : n - 1))),
    point = points[i],
    line = points
      .map((v, j) => getX(j).toFixed(2) + ',' + getY(v.value).toFixed(2))
      .join(' '),
    area =
      n > 1
        ? `${getX(0).toFixed(2)},${h} ${line} ${getX(n - 1).toFixed(2)},${h}`
        : '';
  const format = (x: number) =>
    x.toLocaleString(undefined, { maximumFractionDigits: 5 });
  const startVal = points[0].value;
  const periodDelta = point.value - startVal;
  const periodPct =
    Math.abs(startVal) > 1e-9 ? (periodDelta / Math.abs(startVal)) * 100 : null;
  return (
    <section
      className="qs-chart"
      aria-label={
        forecast ? 'Forecast observations' : 'Historical observations'
      }
    >
      <div className="qs-line">
        <div>
          <span className="qs-muted">{s.source}</span>
          <h2>{s.name}</h2>
        </div>
        {p.length > 12 && (
          <select
            aria-label="Chart observations"
            value={count}
            onChange={(e) => {
              range(e.target.value);
              select(null);
            }}
          >
            <option value="All">All ({p.length})</option>
            {p.length > 60 && <option value="60">Latest 60</option>}
            {p.length > 24 && <option value="24">Latest 24</option>}
            <option value="12">Latest 12</option>
          </select>
        )}
      </div>
      <p className="qs-reading">
        <strong>
          {format(point.value)} <small>{s.unit}</small>
        </strong>
        <span>{point.time}</span>
      </p>
      <div className="qs-series-summary">
        <span>
          Range low <b>{format(min)}</b>
        </span>
        <span>
          Range high <b>{format(max)}</b>
        </span>
        <span>
          Period mean <b>{format(Number(avg.toFixed(3)))}</b>
        </span>
        {i > 0 && (
          <span>
            Change vs start{' '}
            <b>
              {periodDelta > 0 ? '+' : ''}
              {format(Number(periodDelta.toFixed(4)))}
              {periodPct !== null &&
                s.unit !== '%' &&
                ` (${periodPct > 0 ? '+' : ''}${periodPct.toFixed(1)}%)`}
            </b>
          </span>
        )}
        {i > 0 && (
          <span>
            Step change{' '}
            <b>
              {point.value - points[i - 1].value > 0 ? '+' : ''}
              {format(Number((point.value - points[i - 1].value).toFixed(4)))}{' '}
              {s.unit === '%' ? 'pp' : s.unit}
            </b>
          </span>
        )}
      </div>
      <svg
        viewBox={'0 0 ' + w + ' ' + h}
        preserveAspectRatio="none"
        role="img"
        aria-label={
          s.name + ' from ' + points[0].time + ' to ' + points[n - 1].time
        }
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const position = (e.clientX - box.left) / box.width;
          const pixel = position * w;
          const nearest = times.reduce(
            (best, _, idx) =>
              Math.abs(getX(idx) - pixel) < Math.abs(getX(best) - pixel)
                ? idx
                : best,
            0,
          );
          select(Math.max(0, Math.min(n - 1, nearest)));
        }}
      >
        <path d={'M0 8H720 M0 74H720 M0 140H720'} className="qs-gridline" />
        {area && <polygon points={area} className="qs-series-area" />}
        <polyline points={line} className="qs-series" />
        <line x1={getX(i)} y1="0" x2={getX(i)} y2={h} className="qs-guide" />
        <circle
          cx={getX(i)}
          cy={getY(point.value)}
          r="4"
          className="qs-point"
        />
      </svg>
      <div className="qs-range">
        <span>{points[0].time}</span>
        <span>{points[n - 1].time}</span>
      </div>
      <label className="qs-scrub">
        Inspect observation
        <input
          type="range"
          min="0"
          max={Math.max(n - 1, 0)}
          value={i}
          disabled={n === 1}
          aria-valuetext={
            point.time + ', ' + format(point.value) + ' ' + s.unit
          }
          onChange={(e) => select(Number(e.target.value))}
        />
      </label>
    </section>
  );
}
