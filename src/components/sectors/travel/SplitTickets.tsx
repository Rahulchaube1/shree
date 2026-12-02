'use client';
import { useEffect, useRef, useState } from 'react';
import type { RecordItem, Results } from '@/lib/sectors/types';
import { money } from '@/lib/sectors/travel/compare';
export default function SplitTickets({
  values,
}: {
  values: Record<string, string>;
}) {
  const query = new URLSearchParams(values).toString(),
    [result, show] = useState<{
      key: string;
      state: string;
      pairs?: [RecordItem, RecordItem][];
    }>();
  const controller = useRef<AbortController>();
  useEffect(() => () => controller.current?.abort(), [query]);
  const display = result?.key === query ? result : undefined;
  async function compare() {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    show({ key: query, state: 'Checking each leg…' });
    try {
      const ask = async (from: string, to: string, depart: string) => {
        const params = new URLSearchParams({
          ...values,
          tool: 'flights',
          from,
          to,
          depart,
          return: '',
        });
        const response = await fetch('/api/sectors/travel?' + params, {
          signal: c.signal,
        });
        if (!response.ok) throw Error('Unavailable');
        const data: Results = await response.json();
        if (data.stale) throw Error('Stale');
        const best = new Map<string, RecordItem>();
        for (const p of data.items) {
          const f = p.fare;
          if (!f || f.returnDate || f.departure !== depart) continue;
          const was = best.get(f.currency);
          if (!was || f.amount < was.fare!.amount) best.set(f.currency, p);
        }
        return best;
      };
      const [out, back] = await Promise.all([
        ask(values.from, values.to, values.depart),
        ask(values.to, values.from, values.return),
      ]);
      const pairs: [RecordItem, RecordItem][] = [];
      for (const [unit, a] of out) {
        const b = back.get(unit);
        if (b) pairs.push([a, b]);
      }
      if (!c.signal.aborted)
        show({
          key: query,
          state: pairs.length
            ? 'Two bookings, each with its own fare rules.'
            : 'A price in the same currency was not available for both legs.',
          pairs,
        });
    } catch {
      if (!c.signal.aborted)
        show({
          key: query,
          state: 'One of the fare sources could not be checked. Try again.',
        });
    }
  }
  if (!values.return) return null;
  return (
    <section className="qx-split">
      <button
        className="qs-action"
        type="button"
        onClick={compare}
        disabled={display?.state.startsWith('Checking')}
      >
        Compare two one-way tickets
      </button>
      {display && <p role="status">{display.state}</p>}
      {display?.pairs?.map(([a, b]) => (
        <div className="qx-split-result" key={a.fare!.currency}>
          <strong>
            {money(a.fare!.amount + b.fare!.amount, a.fare!.currency)} combined
          </strong>
          {[a, b].map((p) => (
            <a
              key={p.id}
              href={p.links?.[0]?.url || p.url}
              target="_blank"
              rel="noreferrer"
            >
              {p.fare!.route} · {p.fare!.departure} ·{' '}
              {money(p.fare!.amount, p.fare!.currency)} · {p.fare!.seller} ↗
            </a>
          ))}
        </div>
      ))}
    </section>
  );
}
