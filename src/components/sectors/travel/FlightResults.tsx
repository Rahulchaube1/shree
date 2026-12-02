'use client';
import Link from 'next/link';
import SplitTickets from './SplitTickets';
import { partyText, singleEconomy } from '@/lib/sectors/travel/explore-types';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import type {
  FlightLeg,
  RecordItem,
  Results,
  Values,
} from '@/lib/sectors/types';
import {
  airlineName,
  compareFares,
  fareKeys,
  itineraryKey,
  formatMinutes,
  money,
  type FareFilters,
  type FareKey,
} from '@/lib/sectors/travel/compare';
import { Details } from '../Records';
import { AirlineLogo } from './Fares';
import SourceCheck from '../SourceCheck';

const status = {
  empty: 'No matching price',
  unavailable: 'Source unavailable',
  partial: 'Partial inventory',
  returned: 'Offers returned',
};
const stops = (count?: number) =>
  count === undefined
    ? ''
    : count === 0
      ? 'Nonstop'
      : count + ' stop' + (count === 1 ? '' : 's');
function Leg({ leg, label }: { leg: FlightLeg; label: string }) {
  const clock = (s?: string) => s?.match(/T(\d\d:\d\d)/)?.[1] || '';
  const clocks = [clock(leg.departs), clock(leg.arrives)];
  const changes = leg.segments
    ?.slice(0, -1)
    .map((s) => s.to)
    .filter(Boolean);
  const nextDay =
    leg.arrives &&
    leg.departs &&
    leg.arrives.slice(0, 10) !== leg.departs.slice(0, 10)
      ? leg.arrives.slice(0, 10)
      : '';
  return (
    <div className="qf-leg">
      <span>{label}</span>
      <div>
        <b>
          {leg.from} → {leg.to}
        </b>
        <span>
          {[
            clocks[0] && clocks[1]
              ? clocks.join(' – ') +
                (nextDay ? ' · arrives ' + nextDay : '') +
                ' local'
              : '',
            formatMinutes(leg.minutes),
            stops(leg.stops),
            changes?.length ? 'via ' + changes.join(', ') : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
    </div>
  );
}
export default function FlightResults({
  data,
  values,
  endpoint,
  allowCheck,
}: {
  data: Results;
  values: Values;
  endpoint: string;
  allowCheck: boolean;
}) {
  const params = useSearchParams(),
    all = useMemo(
      () => data.items.filter((p) => p.fare && p.fare.amount > 0),
      [data.items],
    );
  const currencies = [...new Set(all.map((p) => p.fare!.currency))].sort();
  const selectedCurrency = params.get('unit') || '';
  const unit = currencies.includes(selectedCurrency)
    ? selectedCurrency
    : currencies.includes('INR')
      ? 'INR'
      : currencies[0] || '';
  const filters: FareFilters = Object.fromEntries(
    fareKeys.map((k) => [k, params.get(k) || '']),
  );
  filters.unit = unit;
  const group = all.filter((p) => p.fare!.currency === unit),
    matches = compareFares(group, filters);
  const airlines = [...new Set(group.map(airlineName).filter(Boolean))].sort(),
    sellers = [...new Set(group.map((p) => p.fare!.seller))].sort();
  const [page, setPage] = useState({ key: '', count: 12 });
  const [selected, setSelected] = useState<string | null>(null),
    linked = params.get('record');
  const detail = all.find((p) => p.id === (selected || linked));
  const filterKey = JSON.stringify(filters),
    count = page.key === filterKey ? page.count : 12;
  function edit(updates: Partial<Record<FareKey, string>>, clear = false) {
    const url = new URL(window.location.href);
    if (clear) fareKeys.forEach((k) => url.searchParams.delete(k));
    for (const [key, val] of Object.entries(updates))
      val ? url.searchParams.set(key, val) : url.searchParams.delete(key);
    url.searchParams.delete('record');
    window.history.replaceState(null, '', url.pathname + url.search);
    setPage({ key: '', count: 12 });
    setSelected(null);
  }
  function close() {
    setSelected(null);
    if (linked) {
      const u = new URL(window.location.href);
      u.searchParams.delete('record');
      window.history.replaceState(null, '', u.pathname + u.search);
    }
  }
  function field(key: FareKey, label: string, options: [string, string][]) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={filters[key] || ''}
          onChange={(e) =>
            edit(
              key === 'unit'
                ? {
                    unit: e.target.value,
                    budgetMin: '',
                    budgetMax: '',
                    seller: '',
                    airline: '',
                  }
                : { [key]: e.target.value },
            )
          }
        >
          {options.map(([value, text]) => (
            <option value={value} key={value}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const sourceCount = data.fareSources?.length || 0;
  const calendar =
    '/sectors/travel?' +
    new URLSearchParams({
      tool: 'fare-calendar',
      from: values.from,
      to: values.to,
      depart: values.depart,
      ...(unit && ['INR', 'GBP', 'USD', 'EUR'].includes(unit)
        ? { currency: unit }
        : {}),
    });
  const low = matches.reduce<RecordItem | undefined>(
    (best, p) => (!best || p.fare!.amount < best.fare!.amount ? p : best),
    undefined,
  );
  const sites = new Map<string, { count: number; min: number }>();
  for (const p of matches) {
    const f = p.fare!,
      site = sites.get(f.seller);
    sites.set(f.seller, {
      count: (site?.count || 0) + 1,
      min: Math.min(site?.min ?? Infinity, f.amount),
    });
  }
  const grouped = new Map<string, RecordItem[]>();
  for (const p of matches) {
    const id = itineraryKey(p);
    if (id) {
      const group = grouped.get(id) || [];
      group.push(p);
      grouped.set(id, group);
    }
  }
  const shared = [...grouped.values()]
    .filter((group) => new Set(group.map((p) => p.fare!.seller)).size > 1)
    .map((group) => group.sort((a, b) => a.fare!.amount - b.fare!.amount))
    .sort((a, b) => a[0].fare!.amount - b[0].fare!.amount);
  return (
    <section className="qt-comparison qf-panel" aria-label="Fare comparison">
      <div className="qf-heading">
        <div>
          <p className="qs-kicker">Flight comparison</p>
          <h3>
            {values.from} → {values.to}
          </h3>
          <p>
            {values.depart}
            {values.return
              ? ' – ' + values.return + ' · Round trip'
              : ' · One way'}{' '}
            · {partyText(values)}
          </p>
        </div>
        <Link className="qs-open" href={calendar}>
          {singleEconomy(values)
            ? 'Compare travel dates ↗'
            : 'One-adult economy calendar ↗'}
        </Link>
      </div>
      {sourceCount > 0 && (
        <details className="qf-sources">
          <summary>
            {all.length} price {all.length === 1 ? 'offer' : 'offers'} ·{' '}
            {sourceCount} sources checked
          </summary>
          <dl>
            {data.fareSources!.map((s) => (
              <div key={s.name}>
                <dt>{s.name}</dt>
                <dd>
                  {status[s.status]}
                  {s.count > 0 ? ' · ' + s.count : ''}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {all.length > 0 ? (
        <>
          <div className="qf-filters">
            {field(
              'unit',
              'Price currency',
              currencies.map((c) => [c, c]),
            )}
            {(['budgetMin', 'budgetMax'] as const).map((key, i) => (
              <label key={key}>
                {i ? 'Maximum' : 'Minimum'} price ({unit})
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={filters[key] || ''}
                  placeholder={i ? 'No maximum' : '0'}
                  onChange={(e) => edit({ [key]: e.target.value })}
                />
              </label>
            ))}
            {field('order', 'Sort by', [
              ['', 'Lowest price'],
              ['high', 'Highest price'],
              ['short', 'Shortest outbound'],
              ['early', 'Earliest departure'],
            ])}
          </div>
          <details
            className="qf-more"
            open={
              fareKeys.some(
                (k) =>
                  [
                    'airline',
                    'seller',
                    'stops',
                    'departTime',
                    'bag',
                    'pricing',
                  ].includes(k) && filters[k],
              ) || undefined
            }
          >
            <summary>Airlines, stops and more filters</summary>
            <div className="qf-filters">
              {field('airline', 'Airline', [
                ['', 'All airlines'],
                ...airlines.map((n): [string, string] => [n, n]),
              ])}
              {field('seller', 'Booking site or source', [
                ['', 'All sites'],
                ...sellers.map((n): [string, string] => [n, n]),
              ])}
              {field('stops', 'Outbound stops', [
                ['', 'Any stops'],
                ['0', 'Nonstop'],
                ['1', '1 stop'],
                ['2', '2+ stops'],
                ['unknown', 'Not supplied'],
              ])}
              {field('departTime', 'Local departure', [
                ['', 'Any time'],
                ['0', '00:00 – 05:59'],
                ['1', '06:00 – 11:59'],
                ['2', '12:00 – 17:59'],
                ['3', '18:00 – 23:59'],
                ['unknown', 'Not supplied'],
              ])}
              {field('bag', 'Baggage information', [
                ['', 'Any fare'],
                ['rules', 'Allowance supplied'],
              ])}
              {field('pricing', 'Price type', [
                ['', 'All prices'],
                ['published', 'Published starting fare'],
                ['quote', 'Inventory quote'],
              ])}
            </div>
          </details>
          <div className="qf-toolbar">
            <div className="qt-tabs" aria-label="Compare by">
              <button
                aria-pressed={!['sites', 'same'].includes(filters.view || '')}
                onClick={() => edit({ view: '' })}
              >
                Flight offers
              </button>
              <button
                aria-pressed={filters.view === 'sites'}
                onClick={() => edit({ view: 'sites' })}
              >
                Booking sites
              </button>
              <button
                aria-pressed={filters.view === 'same'}
                onClick={() => edit({ view: 'same' })}
              >
                Same flight
              </button>
            </div>
            {fareKeys.some((k) => k !== 'unit' && filters[k]) && (
              <button
                className="qs-action"
                onClick={() => edit({ unit }, true)}
              >
                Reset filters
              </button>
            )}
          </div>
          <p role="status" className="qf-summary">
            {matches.length} of {group.length} {unit} offers
            {low && ' · Lowest ' + money(low.fare!.amount, unit)}
          </p>
          {matches.length === 0 && (
            <p className="qs-notice">
              {Number(filters.budgetMin || 0) >
              Number(filters.budgetMax || Infinity)
                ? 'Minimum price exceeds maximum price.'
                : 'No offers match these filters.'}
            </p>
          )}
          {filters.view === 'same' ? (
            <div className="qf-same">
              {shared.length ? (
                shared.slice(0, count).map((group) => (
                  <details key={group[0].id}>
                    <summary>
                      <b>
                        {group[0]
                          .flight!.outbound.segments!.map((s) => s.number)
                          .join(' → ')}
                      </b>{' '}
                      · {group[0].flight!.outbound.departs?.slice(11, 16)} ·{' '}
                      {new Set(group.map((p) => p.fare!.seller)).size} sites ·
                      From {money(group[0].fare!.amount, unit)}
                    </summary>
                    {group.map((p) => (
                      <button key={p.id} onClick={() => setSelected(p.id)}>
                        <b>{p.fare!.seller}</b>
                        <span>{p.title}</span>
                        <strong>{money(p.fare!.amount, unit)} →</strong>
                      </button>
                    ))}
                  </details>
                ))
              ) : (
                <p className="qs-notice">
                  No two sites supplied matching flight numbers, airports and
                  local departure times for these filters.
                </p>
              )}
              {shared.length > count && (
                <button
                  className="qs-action"
                  onClick={() => setPage({ key: filterKey, count: count + 12 })}
                >
                  Show more matching flights
                </button>
              )}
            </div>
          ) : filters.view === 'sites' ? (
            <div className="qf-sites">
              {[...sites]
                .sort((a, b) => a[1].min - b[1].min)
                .map(([site, g]) => (
                  <button
                    key={site}
                    onClick={() => edit({ view: '', seller: site })}
                  >
                    <b>{site}</b>
                    <span>
                      {g.count} {g.count === 1 ? 'offer' : 'offers'}
                    </span>
                    <strong>From {money(g.min, unit)} →</strong>
                  </button>
                ))}
            </div>
          ) : (
            <div className="qf-offers">
              {matches.slice(0, count).map((p) => (
                <article key={p.id} className="qf-card">
                  <div className="qf-flight">
                    <div className="qf-card-head">
                      <AirlineLogo airline={p.carrier} />
                      <div>
                        <h4>{airlineName(p) || p.title}</h4>
                        <small>
                          {p.title !== airlineName(p) ? p.title : ''}
                        </small>
                      </div>
                    </div>
                    <Leg
                      label="Outbound"
                      leg={
                        p.flight?.outbound || {
                          from: values.from,
                          to: values.to,
                        }
                      }
                    />
                    {(p.flight?.checkedBag || p.flight?.cabinBag) && (
                      <p className="qf-bags">
                        {[
                          p.flight.cabinBag &&
                            'Cabin bag · ' + p.flight.cabinBag,
                          p.flight.checkedBag &&
                            'Checked bag · ' + p.flight.checkedBag,
                        ]
                          .filter(Boolean)
                          .join(' / ')}
                      </p>
                    )}
                    {values.return && (
                      <Leg
                        label="Return"
                        leg={
                          p.flight?.inbound || {
                            from: values.to,
                            to: values.from,
                          }
                        }
                      />
                    )}
                  </div>
                  <div className="qf-price">
                    <small>
                      {p.fare!.kind === 'quote'
                        ? 'Inventory quote'
                        : 'Published from'}
                    </small>
                    <strong>{money(p.fare!.amount, unit)}</strong>
                    <b>{p.fare!.seller}</b>
                    <a
                      href={p.links?.[0]?.url || p.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {p.source === 'Amadeus'
                        ? 'Search booking sites'
                        : 'Check price'}{' '}
                      ↗
                    </a>
                    <button
                      onClick={() => setSelected(p.id)}
                      aria-label={
                        'Flight details for ' +
                        p.title +
                        ' from ' +
                        p.fare!.seller
                      }
                    >
                      Flight details
                    </button>
                  </div>
                </article>
              ))}
              {matches.length > count && (
                <button
                  className="qs-action"
                  onClick={() => setPage({ key: filterKey, count: count + 12 })}
                >
                  Show more offers ({matches.length - count})
                </button>
              )}
            </div>
          )}
          {allowCheck && low && (
            <SourceCheck
              key={low.id + low.snapshot}
              endpoint={endpoint}
              item={low}
            />
          )}
        </>
      ) : (
        <p className="qs-notice">
          No source returned a price for this party, cabin and dates. Try the
          fare calendar or search the booking sites below.
        </p>
      )}
      {values.return && <SplitTickets values={values} />}
      {!!data.otherDates?.length && (
        <details className="qf-sources" open={all.length ? undefined : true}>
          <summary>Other departure dates this month</summary>
          <p>
            Lowest published one-way fare returned for each date and currency.
            Select a date to compare its offers.
          </p>
          <div className="qf-dates">
            {data.otherDates.map((d) => (
              <Link
                key={d.departure + d.currency}
                href={
                  '/sectors/travel?' +
                  new URLSearchParams({
                    tool: 'flights',
                    from: values.from,
                    to: values.to,
                    depart: d.departure,
                    unit: d.currency,
                  })
                }
              >
                <time dateTime={d.departure}>
                  {new Date(d.departure + 'T12:00:00Z').toLocaleDateString(
                    undefined,
                    {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      timeZone: 'UTC',
                    },
                  )}
                </time>
                <b>{money(d.amount, d.currency)}</b>
                <small>{d.seller}</small>
              </Link>
            ))}
          </div>
        </details>
      )}
      {data.alternatives?.from.length || data.alternatives?.to.length ? (
        <details className="qf-sources">
          <summary>Compare nearby airports</summary>
          <p>
            Scheduled airports within 120 km in the same country. Distances are
            straight-line estimates from the selected airport.
          </p>
          {(['from', 'to'] as const).map((side) => (
            <div className="qf-alternatives" key={side}>
              {data
                .alternatives![side].filter(
                  (a) => a.iata !== (side === 'from' ? values.to : values.from),
                )
                .map((a) => (
                  <Link
                    key={a.iata}
                    href={
                      '/sectors/travel?' +
                      new URLSearchParams({
                        tool: 'flights',
                        ...values,
                        [side]: a.iata,
                      })
                    }
                  >
                    {side === 'from' ? 'Fly from' : 'Fly to'} {a.iata} ·{' '}
                    {a.name} · {a.km} km ↗
                  </Link>
                ))}
            </div>
          ))}
          <a
            className="qs-open"
            href="https://ourairports.com/data/"
            target="_blank"
            rel="noreferrer"
          >
            Airport directory · OurAirports ↗
          </a>
        </details>
      ) : null}
      {detail && (
        <Details
          p={detail}
          close={close}
          endpoint={endpoint}
          allowCheck={allowCheck}
        />
      )}
    </section>
  );
}
