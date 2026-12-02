'use client';
import Link from 'next/link';
import type { RecordItem } from '@/lib/sectors/types';
import SourceCheck from '../SourceCheck';
export function AirlineLogo({ airline }: { airline?: RecordItem['carrier'] }) {
  if (!airline || !/^[A-Z0-9]{2}$/.test(airline.code)) return null;
  return (
    <img
      className="qt-airline"
      src={'https://images.kiwi.com/airlines/64/' + airline.code + '.png'}
      alt={airline.name + ' logo'}
      width={32}
      height={32}
      loading="lazy"
      onError={(e) => {
        e.currentTarget.hidden = true;
      }}
    />
  );
}
const money = (price: number, unit: string) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: unit,
    currencyDisplay: 'code',
    maximumFractionDigits: 2,
  }).format(price);
export default function Fares({
  items,
  mode,
  values,
  endpoint,
  allowCheck,
}: {
  items: RecordItem[];
  mode: string;
  values: Record<string, string>;
  endpoint: string;
  allowCheck: boolean;
}) {
  const usable = items.filter(
    (p) => p.fare && p.fare.amount > 0 && /^[A-Z]{3}$/.test(p.fare.currency),
  );
  if (!usable.length) return null;
  if (mode === 'fare-calendar') {
    const [year, month] = values.depart.split('-').map(Number);
    const start = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7,
      days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const fares = new Map(usable.map((p) => [p.date, p])),
      sorted = [...usable].sort((a, b) => a.fare!.amount - b.fare!.amount),
      lowest = sorted[0];
    return (
      <section className="qt-calendar">
        <div className="qt-map-head">
          <h3>
            {new Date(Date.UTC(year, month - 1, 1, 12)).toLocaleDateString(
              undefined,
              { month: 'long', year: 'numeric', timeZone: 'UTC' },
            )}
          </h3>
          <span>
            Lowest published ·{' '}
            {money(lowest.fare!.amount, lowest.fare!.currency)}
          </span>
        </div>
        <div className="qt-cal-grid">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => (
            <b key={x}>{x}</b>
          ))}
          {Array.from({ length: start }, (_, i) => (
            <span aria-hidden="true" key={'blank' + i} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const day =
                values.depart.slice(0, 7) +
                '-' +
                String(i + 1).padStart(2, '0'),
              p = fares.get(day);
            return p?.fare ? (
              <Link
                key={day}
                data-low={p.fare.amount === lowest.fare!.amount}
                title={
                  p.fare.seller + ' · ' + money(p.fare.amount, p.fare.currency)
                }
                aria-label={
                  'Compare flights on ' +
                  day +
                  ' from ' +
                  money(p.fare.amount, p.fare.currency)
                }
                href={
                  '/sectors/travel?' +
                  new URLSearchParams({
                    tool: 'flights',
                    from: values.from,
                    to: values.to,
                    depart: day,
                  })
                }
              >
                <span>{i + 1}</span>
                <strong>
                  {new Intl.NumberFormat(undefined, {
                    style: 'currency',
                    currency: p.fare.currency,
                    maximumFractionDigits: 2,
                  }).format(p.fare.amount)}
                </strong>
              </Link>
            ) : (
              <span className="qt-no-fare" key={day} title="No published fare">
                <span>{i + 1}</span>
              </span>
            );
          })}
        </div>
      </section>
    );
  }
  const groups = new Map<string, RecordItem[]>();
  for (const p of usable) {
    const f = p.fare!,
      key = [f.kind, f.currency, f.route, f.departure, f.returnDate].join('|');
    groups.set(key, [...(groups.get(key) || []), p]);
  }
  return (
    <>
      {[...groups.entries()].map(([key, group]) => {
        const sorted = [...group].sort(
            (a, b) => a.fare!.amount - b.fare!.amount,
          ),
          cheap = sorted[0],
          fare = cheap.fare!;
        const suppliers = new Map<string, RecordItem>();
        for (const p of sorted)
          if (!suppliers.has(p.fare!.seller)) suppliers.set(p.fare!.seller, p);
        const choices =
          mode === 'ground-tickets'
            ? sorted.slice(0, 5)
            : [...suppliers.values()];
        return (
          <section
            className="qt-comparison"
            key={key}
            aria-label="Fare comparison"
          >
            <p className="qs-kicker">
              {fare.kind === 'published'
                ? 'Published starting fares'
                : 'Available inventory'}{' '}
              · {fare.currency}
            </p>
            <div className="qt-fare-heading">
              <div>
                <h3>{fare.route}</h3>
                <span>
                  {fare.departure}
                  {fare.returnDate ? ' – ' + fare.returnDate : ' · One way'} · 1
                  adult
                </span>
              </div>
              <div>
                <small>Lowest returned</small>
                <strong>{money(fare.amount, fare.currency)}</strong>
              </div>
            </div>
            <ul>
              {choices.map((p) => (
                <li key={p.id}>
                  <AirlineLogo airline={p.carrier} />
                  <div>
                    <b>
                      {mode === 'ground-tickets' ? p.title : p.fare!.seller}
                    </b>
                    <small>
                      {mode === 'ground-tickets'
                        ? p.source
                        : p.carrier?.name || p.title}
                    </small>
                  </div>
                  <strong>{money(p.fare!.amount, p.fare!.currency)}</strong>
                  <a
                    href={p.links?.[0]?.url || p.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={
                      'Check price for ' + p.title + ' with ' + p.fare!.seller
                    }
                  >
                    Check price ↗
                  </a>
                </li>
              ))}
            </ul>
            {allowCheck && (
              <SourceCheck
                key={cheap.id + cheap.snapshot}
                item={cheap}
                endpoint={endpoint}
              />
            )}
          </section>
        );
      })}
    </>
  );
}
