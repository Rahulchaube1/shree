'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import AirportField from './AirportField';
const base = '/sectors/travel';
const tools = {
  flights: { label: 'Flights', from: 'DEL', to: 'BOM', button: 'Find flights' },
  'ground-tickets': {
    label: 'Train & bus',
    from: 'Prague',
    to: 'Brno',
    button: 'Find tickets',
  },
  'trip-essentials': {
    label: 'Trip essentials',
    from: 'Tokyo',
    to: '',
    button: 'Check destination',
  },
  'place-map': {
    label: 'Places',
    from: 'Jaipur',
    to: '',
    button: 'Explore map',
  },
};
type Tool = keyof typeof tools;
export default function Planner() {
  const router = useRouter(),
    [tool, select] = useState<Tool>('flights'),
    [from, origin] = useState('DEL'),
    [to, destination] = useState('BOM');
  const [day, date] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  );
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  function switchTo(k: Tool) {
    select(k);
    origin(tools[k].from);
    destination(tools[k].to);
  }
  return (
    <section className="qt-planner" aria-label="Trip planner">
      <div className="qt-planner-heading">
        <div>
          <p className="qs-kicker">Trip planner</p>
          <h2>Where are you headed?</h2>
        </div>
        <img
          src="/brand/qknows/sectors/travel-scene.webp"
          alt=""
          width="96"
          height="84"
        />
      </div>
      <div className="qt-tabs" aria-label="Journey type">
        {(Object.keys(tools) as Tool[]).map((k) => (
          <button
            type="button"
            aria-pressed={tool === k}
            key={k}
            onClick={() => switchTo(k)}
          >
            {tools[k].label}
          </button>
        ))}
      </div>
      <form
        className="qt-plan-form"
        onSubmit={(e) => {
          e.preventDefault();
          const p = new URLSearchParams({ tool });
          if (tool === 'place-map' || tool === 'trip-essentials')
            p.set('place', from.trim());
          else {
            p.set('from', from.trim());
            p.set('to', to.trim());
            p.set('depart', day);
          }
          router.push(base + '?' + p);
        }}
      >
        <label>
          {tool === 'place-map' || tool === 'trip-essentials'
            ? 'Destination'
            : 'From'}
          {tool === 'flights' ? (
            <AirportField name="from" value={from} change={origin} />
          ) : (
            <input
              name="from"
              required
              maxLength={100}
              value={from}
              onChange={(e) => origin(e.target.value)}
            />
          )}
        </label>
        {tool !== 'place-map' && tool !== 'trip-essentials' && (
          <>
            <button
              className="qt-swap"
              aria-label="Swap origin and destination"
              type="button"
              onClick={() => {
                origin(to);
                destination(from);
              }}
            >
              ⇄
            </button>
            <label>
              To
              {tool === 'flights' ? (
                <AirportField name="to" value={to} change={destination} />
              ) : (
                <input
                  name="to"
                  required
                  maxLength={100}
                  value={to}
                  onChange={(e) => destination(e.target.value)}
                />
              )}
            </label>
            <label>
              Depart
              <input
                type="date"
                name="depart"
                required
                min={today}
                value={day}
                onChange={(e) => date(e.target.value)}
              />
            </label>
          </>
        )}
        <button className="qs-submit" type="submit">
          {tools[tool].button}
        </button>
      </form>
      <div className="qt-shortcuts">
        {[
          ['explore', 'Explore flights on a map'],
          ['fare-calendar', 'Compare dates'],
          ['flight-status', 'Track a flight'],
          ['station-board', 'Track a train or bus'],
          ['road-traffic', 'Road conditions'],
        ].map(([id, label]) => (
          <Link key={id} href={base + '?tool=' + id}>
            {label} <span aria-hidden="true">↗</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
