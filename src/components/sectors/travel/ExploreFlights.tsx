'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import SplitTickets from './SplitTickets';
import AirportField from './AirportField';
import { SaveSearch } from '../Saved';
import { accountStorage } from '@/lib/account/browser';
import {
  cabins,
  conversion,
  fitsFare,
  partyText,
  type ExploreFeed,
  type Destination,
  type ExploreFilters,
  type ExplorePrice,
} from '@/lib/sectors/travel/explore-types';
import type { Results } from '@/lib/sectors/types';
import { money, formatMinutes } from '@/lib/sectors/travel/compare';
import type { ViewBox } from './ExploreMap';
const MapView = dynamic(() => import('./ExploreMap'), { ssr: false });
const base = '/sectors/travel';
const day = (time: number) => new Date(time).toISOString().slice(0, 10);
const today = () => day(Date.now());
function safeDay(input: string | null, fallback: string) {
  return input &&
    /^\d{4}-\d{2}-\d{2}$/.test(input) &&
    Number.isFinite(Date.parse(input)) &&
    day(Date.parse(input)) === input
    ? input
    : fallback;
}
const searchLink = (values: Record<string, string>) =>
  base + '?' + new URLSearchParams(values);
const unique = (values: string[]) =>
  [...new Set(values.filter(Boolean))].sort();
async function read<T>(url: string, signal: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal, cache: 'no-store' });
  if (!r.ok) throw Error('Source unavailable');
  return r.json();
}
function inArea(p: Destination, b: ViewBox) {
  if (p.lat < b.south || p.lat > b.north) return false;
  if (b.east - b.west >= 360) return true;
  const longitude = (((p.lon - b.west) % 360) + 360) % 360;
  return longitude <= b.east - b.west;
}
type Brief = {
  guide?: {
    title: string;
    summary: string;
    url: string;
    image?: string;
    credit?: string;
  };
  weather?: { celsius: number; time: string; conditions?: string; url: string };
  stale?: boolean;
};
type Watch = {
  key: string;
  name: string;
  href: string;
  unit: string;
  amount: number;
  previous?: number;
  time: string;
};
type Checked = {
  key: string;
  items: ExplorePrice[];
  busy: boolean;
  error?: boolean;
};
function loadWatches(): Watch[] {
  try {
    return JSON.parse(accountStorage.getItem('explore-fares-v1') || '[]');
  } catch {
    return [];
  }
}
function subscribeQuery(listener: () => void) {
  window.addEventListener('popstate', listener);
  window.addEventListener('qknow-explore-change', listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener('qknow-explore-change', listener);
  };
}
export default function ExploreFlights() {
  const params = useSearchParams(),
    raw = useSyncExternalStore(
      subscribeQuery,
      () => window.location.search.slice(1),
      () => params.toString(),
    ),
    qp = new URLSearchParams(raw);
  const origin = (qp.get('from') || 'DEL').toUpperCase(),
    extra = qp.get('extra') || '',
    codes = unique([origin, ...extra.toUpperCase().split(',')])
      .filter((c) => /^[A-Z]{3}$/.test(c))
      .slice(0, 3);
  const codeKey = codes.join(','),
    selected = (qp.get('to') || '').toUpperCase();
  const departure = safeDay(qp.get('depart'), day(Date.now() + 86400000));
  const q: ExploreFilters = {
    kind: qp.get('kind') === 'oneway' ? 'oneway' : 'return',
    timing: qp.get('timing') || (qp.get('depart') ? 'specific' : 'flexible'),
    depart: departure,
    back: safeDay(
      qp.get('return'),
      day(Date.parse(departure + 'T12:00Z') + 7 * 86400000),
    ),
    month: qp.get('month') || '',
    length: qp.get('length') || '',
    money: qp.get('money') || 'INR',
    budget: qp.get('budget') || '',
    stops: qp.get('stops') || '',
    airline: qp.get('airline') || '',
    hours: qp.get('hours') || '',
    time: qp.get('time') || '',
    bags: qp.get('bags') || '',
    region: qp.get('region') || '',
    query: qp.get('q') || '',
    priced: qp.get('priced') || '',
    adults: qp.get('adults') || '1',
    ages: qp.get('ages') || '',
    cabin: qp.get('cabin') || 'economy',
  };
  if (!/^[A-Z]{3}$/.test(q.money)) q.money = 'INR';
  const [feeds, setFeeds] = useState<ExploreFeed[]>([]),
    [progress, setProgress] = useState('Loading routes…'),
    [version, refresh] = useState(0);
  const [area, setArea] = useState<ViewBox>(),
    [mobile, setMobile] = useState('list'),
    [focusAirport, lookupAirport] = useState<Destination>(),
    [brief, setBrief] = useState<Brief>();
  const [checked, setChecked] = useState<Checked>(),
    [watch, setWatch] = useState<Watch[]>([]),
    [copy, setCopy] = useState('');
  const [page, setPage] = useState({ key: '', limit: 18 }),
    [orig, setOrig] = useState(origin),
    [extraInput, setExtra] = useState(extra),
    [ages, setAges] = useState(q.ages),
    [fieldsError, error] = useState('');
  useEffect(() => {
    setOrig(origin);
    setExtra(extra);
    setAges(q.ages);
  }, [origin, extra, q.ages]);
  useEffect(() => {
    setWatch(loadWatches());
  }, []);
  function change(values: Record<string, string>, push = false) {
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(values))
      v ? url.searchParams.set(k, v) : url.searchParams.delete(k);
    (push ? window.history.pushState : window.history.replaceState).call(
      window.history,
      null,
      '',
      url.pathname + url.search,
    );
    window.dispatchEvent(new Event('qknow-explore-change'));
    setCopy('');
    error('');
  }
  useEffect(() => {
    const c = new AbortController();
    setFeeds([]);
    setProgress('Loading routes…');
    setArea(undefined);
    Promise.allSettled(
      codeKey
        .split(',')
        .filter(Boolean)
        .map((code) =>
          read<ExploreFeed>(
            '/api/sectors/travel/explore?from=' + code,
            c.signal,
          ),
        ),
    ).then((r) => {
      if (c.signal.aborted) return;
      const good = r.flatMap((x) =>
        x.status === 'fulfilled' ? [x.value] : [],
      );
      setFeeds(good);
      setProgress(
        !good.length
          ? 'No origin source could be reached. Check the airport code or refresh.'
          : good.length < r.length
            ? 'Some origins could not be checked.'
            : '',
      );
    });
    return () => c.abort();
  }, [codeKey, version]);
  useEffect(() => {
    const c = new AbortController();
    lookupAirport(undefined);
    setBrief(undefined);
    if (!/^[A-Z]{3}$/.test(selected)) return;
    read<{ items: Destination[] }>(
      '/api/sectors/travel/airports?q=' + selected,
      c.signal,
    )
      .then((d) => {
        const p = d.items.find((x) => x.code === selected);
        if (p && !c.signal.aborted)
          lookupAirport({ ...p, region: '', routes: [], fares: [] });
      })
      .catch(() => {});
    read<Brief>('/api/sectors/travel/destination?code=' + selected, c.signal)
      .then((d) => {
        if (!c.signal.aborted) setBrief(d);
      })
      .catch(() => {});
    return () => c.abort();
  }, [selected]);
  const directory = useMemo(() => {
    const together = new Map<string, Destination>();
    for (const f of feeds)
      for (const p of f.destinations) {
        const prior = together.get(p.code);
        if (prior) {
          prior.routes.push(...p.routes);
          prior.fares.push(...p.fares);
        } else
          together.set(p.code, {
            ...p,
            routes: [...p.routes],
            fares: [...p.fares],
          });
      }
    if (focusAirport && !together.has(focusAirport.code))
      together.set(focusAirport.code, focusAirport);
    return [...together.values()];
  }, [feeds, focusAirport]);
  const chosen = directory.find((p) => p.code === selected),
    eligibleOrigins = codes.filter((c) => c !== selected),
    requestedOrigin = qp.get('start') || '',
    choiceFrom = eligibleOrigins.includes(requestedOrigin)
      ? requestedOrigin
      : eligibleOrigins.includes(origin)
        ? origin
        : eligibleOrigins[0] || '';
  const exactValues = {
    tool: 'flights',
    from: choiceFrom,
    to: selected,
    depart: q.depart,
    return: q.kind === 'return' ? q.back : '',
    adults: q.adults,
    ages: q.ages,
    cabin: q.cabin,
  };
  const checkKey =
    selected && choiceFrom && selected !== choiceFrom && q.timing === 'specific'
      ? new URLSearchParams(exactValues).toString()
      : '';
  useEffect(() => {
    const c = new AbortController();
    setChecked(undefined);
    if (!checkKey) return;
    setChecked({ key: checkKey, items: [], busy: true });
    read<Results>('/api/sectors/travel?' + checkKey, c.signal)
      .then((d) => {
        if (c.signal.aborted) return;
        const items = d.items.flatMap((p) =>
          p.fare
            ? [
                {
                  from: choiceFrom,
                  to: selected,
                  depart: p.fare.departure,
                  back: p.fare.returnDate,
                  amount: p.fare.amount,
                  unit: p.fare.currency,
                  source: p.fare.seller,
                  url: p.links?.[0]?.url || p.url,
                  airline: p.carrier?.name,
                  airlineCode: p.carrier?.code,
                  stops: p.flight?.outbound.stops,
                  returnStops: p.flight?.inbound?.stops,
                  minutes: p.flight?.outbound.minutes,
                  localTime: p.flight?.outbound.departs,
                  cabinBag: p.flight?.cabinBag,
                  checkedBag: p.flight?.checkedBag,
                },
              ]
            : [],
        );
        setChecked({ key: checkKey, items, busy: false });
      })
      .catch(() => {
        if (!c.signal.aborted)
          setChecked({ key: checkKey, items: [], busy: false, error: true });
      });
    return () => c.abort();
  }, [checkKey, version, choiceFrom, selected]);
  useEffect(() => {
    if (!selected || !chosen) return;
    const id = requestAnimationFrame(() =>
      document
        .getElementById('explore-selection')
        ?.scrollIntoView({ block: 'nearest' }),
    );
    return () => cancelAnimationFrame(id);
  }, [selected, chosen?.code]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) refresh((v) => v + 1);
    }, 180000);
    return () => window.clearInterval(timer);
  }, []);
  const rates = feeds.find((f) => f.rateDate)?.rates || {},
    date = feeds.find((f) => f.rateDate)?.rateDate;
  function offers(p: Destination) {
    const verified =
      selected === p.code && checked?.key === checkKey
        ? checked?.items || []
        : [];
    return [
      ...p.fares.filter(
        (f) =>
          (p.code !== selected || f.from === choiceFrom) &&
          fitsFare(f, q, rates),
      ),
      ...verified.filter((f) => fitsFare(f, q, rates, true)),
    ].sort(
      (x, y) =>
        (conversion(x.amount, x.unit, q.money, rates) ?? Infinity) -
        (conversion(y.amount, y.unit, q.money, rates) ?? Infinity),
    );
  }
  const airlines = unique(
    directory.flatMap((p) => [
      ...p.routes.flatMap((r) => r.airlines),
      ...p.fares.map((f) => f.airlineCode || f.airline || ''),
    ]),
  );
  const pricedOnly = !!(q.priced || q.budget || q.time || q.bags);
  const ranked = directory
    .flatMap((p) => {
      const text = [p.name, p.code, p.country, p.airport, p.region]
        .join(' ')
        .toLowerCase();
      if (
        (q.query && !text.includes(q.query.toLowerCase())) ||
        (q.region && p.region !== q.region) ||
        (area && !inArea(p, area))
      )
        return [];
      const fares = offers(p),
        best = fares[0];
      const routes = p.routes.filter(
        (r) =>
          (!q.airline || r.airlines.includes(q.airline)) &&
          (!q.hours || (r.minutes && r.minutes <= Number(q.hours) * 60)),
      );
      if (
        !best &&
        (pricedOnly || ((q.airline || q.hours || q.stops) && !routes.length))
      )
        return [];
      const cost = best
        ? conversion(best.amount, best.unit, q.money, rates)
        : undefined;
      return [{ p, best, cost, routes }];
    })
    .sort(
      (a, b) =>
        (a.cost ?? Infinity) - (b.cost ?? Infinity) ||
        a.p.name.localeCompare(b.p.name),
    );
  const tag = (f: ExplorePrice, cost?: number) =>
    cost === undefined || q.money === f.unit
      ? money(f.amount, f.unit)
      : '≈ ' + money(Math.round(cost), q.money);
  const origins = useMemo(() => feeds.map((f) => f.origin), [feeds]);
  const markers = ranked.map(({ p, best, cost }) => ({
    ...p,
    tag: best
      ? (cost !== undefined && best.unit !== q.money ? '≈' : '') +
        new Intl.NumberFormat(undefined, {
          style: 'currency',
          currency: cost === undefined ? best.unit : q.money,
          currencyDisplay: 'narrowSymbol',
          maximumFractionDigits: 0,
          minimumFractionDigits: 0,
        }).format(cost ?? best.amount)
      : undefined,
  }));
  const show = q.query.toUpperCase(),
    limit = page.key === raw ? page.limit : 18;
  const best = chosen ? offers(chosen)[0] : undefined,
    rate = best
      ? conversion(best.amount, best.unit, q.money, rates)
      : undefined;
  function chooseDestination(to: string) {
    const row = ranked.find((v) => v.p.code === to);
    const from = [requestedOrigin, row?.best?.from, origin, ...codes].find(
      (c) => c && c !== to && codes.includes(c),
    );
    change({ to, start: codes.length > 1 ? from || '' : '' }, true);
  }
  const onwards =
    chosen && choiceFrom
      ? {
          ...exactValues,
          from: best?.from || choiceFrom,
          to: chosen.code,
          depart: best?.depart || q.depart,
          return: q.kind === 'return' ? best?.back || q.back : '',
        }
      : null;
  const link = onwards ? searchLink(onwards) : '';
  const key =
    best && chosen
      ? JSON.stringify([
          best.from,
          chosen.code,
          best.depart,
          best.back || '',
          q.adults,
          q.ages,
          q.cabin,
          best.unit,
          q.stops,
          q.bags,
          q.airline,
          q.hours,
          q.time,
          q.budget,
          q.money,
        ])
      : '';
  const watched = watch.find((w) => w.key === key);
  useEffect(() => {
    if (!key || !best || progress || feeds.some((f) => f.stale)) return;
    const list = loadWatches(),
      i = list.findIndex((w) => w.key === key);
    if (i < 0 || list[i].amount === best.amount) return;
    const updated = list.map((w, j) =>
      j === i
        ? {
            ...w,
            previous: w.amount,
            amount: best.amount,
            time: new Date().toISOString(),
          }
        : w,
    );
    accountStorage.setItem('explore-fares-v1', JSON.stringify(updated));
    setWatch(updated);
  }, [key, best?.amount, progress, feeds]);
  function persist(list: Watch[]) {
    accountStorage.setItem('explore-fares-v1', JSON.stringify(list));
    setWatch(list);
  }
  const monthChoices = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + i);
    return [
      d.toISOString().slice(0, 7),
      d.toLocaleDateString(undefined, {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }),
    ];
  });
  function select(
    k: string,
    title: string,
    value: string,
    options: string[][],
  ) {
    return (
      <label>
        {title}
        <select
          aria-label={title}
          value={value}
          onChange={(e) => {
            const value = e.target.value;
            if (
              k === 'adults' &&
              (Number(value) + q.ages.split(',').filter(Boolean).length > 9 ||
                q.ages.split(',').filter((x) => x && +x < 2).length >
                  Number(value))
            ) {
              error('Choose up to nine travellers and one infant per adult.');
              return;
            }
            change({ [k]: value });
          }}
        >
          {options.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <section className="qx-desk" aria-label="Explore flights">
      <div className="qx-title">
        <div>
          <p className="qs-kicker">Flight explorer</p>
          <h2>Where can you go?</h2>
        </div>
        <Link
          className="qs-open"
          href={searchLink({
            tool: 'flights',
            from: origin,
            ...(selected ? { to: selected } : {}),
          })}
        >
          Search a route ↗
        </Link>
      </div>
      <form
        className="qx-search"
        onSubmit={(e) => {
          e.preventDefault();
          const more = unique(
            extraInput
              .toUpperCase()
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean),
          );
          if (more.length > 2 || more.some((c) => !/^[A-Z]{3}$/.test(c))) {
            error('Enter up to two additional three-letter airport codes.');
            return;
          }
          change(
            {
              from: orig.trim().toUpperCase(),
              extra: more.join(','),
              start: '',
            },
            true,
          );
        }}
      >
        <label>
          Where from?
          <AirportField name="origin" value={orig} change={setOrig} />
        </label>
        <label>
          Other origins <small>(optional)</small>
          <input
            value={extraInput}
            placeholder="e.g. LGW, STN"
            onChange={(e) => setExtra(e.target.value)}
          />
        </label>
        <button className="qs-submit" type="submit">
          Explore routes
        </button>
      </form>
      <div className="qx-filters">
        {select('kind', 'Trip', q.kind, [
          ['return', 'Round trip'],
          ['oneway', 'One way'],
        ])}
        {select('timing', 'Dates', q.timing, [
          ['flexible', 'Flexible dates'],
          ['specific', 'Specific dates'],
        ])}
        {q.timing === 'specific' ? (
          <>
            <label>
              Departure
              <input
                type="date"
                min={today()}
                value={q.depart}
                onChange={(e) => {
                  if (e.target.value)
                    change({
                      depart: e.target.value,
                      ...(q.back < e.target.value
                        ? { return: e.target.value }
                        : {}),
                    });
                }}
              />
            </label>
            {q.kind === 'return' && (
              <label>
                Return
                <input
                  type="date"
                  min={q.depart}
                  value={q.back}
                  onChange={(e) => {
                    if (e.target.value >= q.depart)
                      change({ return: e.target.value });
                  }}
                />
              </label>
            )}
          </>
        ) : (
          <>
            {select('month', 'Travel period', q.month, [
              ['', 'Next six months'],
              ...monthChoices,
            ])}
            {q.kind === 'return' &&
              select('length', 'Trip length', q.length, [
                ['', 'Any length'],
                ['weekend', 'Weekend · 1–3 nights'],
                ['week', 'About one week'],
                ['fortnight', 'About two weeks'],
              ])}
          </>
        )}
        {select(
          'money',
          'Display currency',
          q.money,
          unique([
            'INR',
            'USD',
            'GBP',
            'EUR',
            'JPY',
            'AUD',
            'CAD',
            'BRL',
            'CHF',
            ...Object.keys(rates),
          ]).map((v) => [v, v]),
        )}
        <label>
          Maximum price
          <input
            type="number"
            step="any"
            min="0"
            value={q.budget}
            placeholder={'Any · ' + q.money}
            onChange={(e) => change({ budget: e.target.value })}
          />
        </label>
      </div>
      <details className="qx-controls">
        <summary>Travellers, cabin and flight filters</summary>
        <div className="qx-filters">
          {select(
            'adults',
            'Adults',
            q.adults,
            Array.from({ length: 9 }, (_, i) => [String(i + 1), String(i + 1)]),
          )}
          <label>
            Children’s ages
            <input
              value={ages}
              placeholder="e.g. 2, 10"
              onChange={(e) => setAges(e.target.value)}
              onBlur={() => {
                const list = ages
                  .split(',')
                  .map((v) => v.trim())
                  .filter(Boolean);
                if (
                  list.some((v) => !/^(?:\d|1[0-7])$/.test(v)) ||
                  list.length + Number(q.adults) > 9 ||
                  list.filter((v) => +v < 2).length > Number(q.adults)
                ) {
                  error(
                    'Enter ages 0–17 and at most nine travellers, with one infant per adult.',
                  );
                  setAges(q.ages);
                  return;
                }
                change({ ages: list.join(',') });
              }}
            />
          </label>
          {select('cabin', 'Cabin', q.cabin, Object.entries(cabins))}
          {select('stops', 'Stops per leg', q.stops, [
            ['', 'Any stops'],
            ['0', 'Nonstop'],
            ['1', 'Up to 1 stop'],
            ['2', 'Up to 2 stops'],
          ])}
          {select('airline', 'Airline', q.airline, [
            ['', 'All airlines'],
            ...airlines.map((v) => [v, v]),
          ])}
          {select('hours', 'Outbound duration', q.hours, [
            ['', 'Any duration'],
            ['2', 'Up to 2 hours'],
            ['4', 'Up to 4 hours'],
            ['8', 'Up to 8 hours'],
            ['12', 'Up to 12 hours'],
          ])}
          {select('time', 'Departure time', q.time, [
            ['', 'Any local time'],
            ['0', '00:00–05:59'],
            ['1', '06:00–11:59'],
            ['2', '12:00–17:59'],
            ['3', '18:00–23:59'],
          ])}
          {select('bags', 'Baggage information', q.bags, [
            ['', 'All fares'],
            ['cabin', 'Cabin allowance supplied'],
            ['checked', 'Checked allowance supplied'],
          ])}
          {select('region', 'Region', q.region, [
            ['', 'Anywhere'],
            ...unique(directory.map((v) => v.region)).map((v) => [v, v]),
          ])}
        </div>
      </details>
      {fieldsError && (
        <p role="alert" className="qs-notice">
          {fieldsError}
        </p>
      )}
      <div className="qx-tools">
        <SaveSearch
          item={{
            href: base + '?' + raw,
            label:
              'Explore flights · ' +
              codes.join(', ') +
              (selected ? ' → ' + selected : ''),
            sector: 'travel',
          }}
        />
        <button
          className="qs-action"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.href);
              setCopy('Search link copied');
            } catch {
              setCopy(window.location.href);
            }
          }}
        >
          Share explore search
        </button>
        <button className="qs-action" onClick={() => refresh((n) => n + 1)}>
          Refresh sources
        </button>
        {area && (
          <button className="qs-action" onClick={() => setArea(undefined)}>
            Clear map area
          </button>
        )}
        {copy && <span role="status">{copy}</span>}
      </div>
      {progress && (
        <p className="qs-notice" role="status">
          {progress}
        </p>
      )}
      <div className="qx-browser" data-mobile={mobile}>
        <div className="qx-switch" aria-label="Explorer view">
          <button
            aria-pressed={mobile === 'list'}
            onClick={() => setMobile('list')}
          >
            List
          </button>
          <button
            aria-pressed={mobile === 'map'}
            onClick={() => setMobile('map')}
          >
            Map
          </button>
        </div>
        <div className="qx-list">
          <div className="qx-listbar">
            <label>
              Where to?
              <input
                type="search"
                value={q.query}
                placeholder="City, country or airport"
                onChange={(e) => change({ q: e.target.value })}
              />
            </label>
            <label className="qx-checkbox">
              <input
                type="checkbox"
                checked={q.priced === '1'}
                onChange={(e) =>
                  change({ priced: e.target.checked ? '1' : '' })
                }
              />
              Only with a price
            </label>
          </div>
          <p className="qx-count" role="status">
            {ranked.length} destinations · {ranked.filter((p) => p.best).length}{' '}
            with matching fares
          </p>
          {!ranked.length && !progress && (
            <p className="qs-notice">
              No destinations match these filters. Change the dates or budget to
              see more routes.
            </p>
          )}
          {/^[A-Z]{3}$/.test(show) &&
            !ranked.some((v) => v.p.code === show) &&
            !codes.includes(show) && (
              <button
                className="qs-action"
                onClick={() => chooseDestination(show)}
              >
                Look up {show} airport
              </button>
            )}
          <div className="qx-rows">
            {ranked.slice(0, limit).map(({ p, best, cost, routes }) => (
              <button
                className="qx-row"
                key={p.code}
                aria-pressed={selected === p.code}
                onClick={() => chooseDestination(p.code)}
              >
                <div>
                  <b>{p.name}</b>
                  <span>
                    {p.code} · {p.country}
                  </span>
                </div>
                <div>
                  {best ? (
                    <>
                      <strong>{tag(best, cost)}</strong>
                      <small>
                        {best.depart}
                        {best.back ? ' – ' + best.back : ''}
                      </small>
                    </>
                  ) : (
                    <>
                      <strong>Check dates</strong>
                      <small>
                        {routes[0]?.minutes
                          ? 'Direct route · ' + formatMinutes(routes[0].minutes)
                          : p.airport}
                      </small>
                    </>
                  )}
                </div>
              </button>
            ))}
          </div>
          {ranked.length > limit && (
            <button
              className="qs-action"
              onClick={() => setPage({ key: raw, limit: limit + 24 })}
            >
              Show more destinations
            </button>
          )}
        </div>
        <MapView
          origins={origins}
          points={markers}
          focus={selected}
          onSelect={chooseDestination}
          onArea={setArea}
        />
      </div>
      {chosen && (
        <section
          id="explore-selection"
          className="qx-selected"
          aria-label="Selected destination"
        >
          <div className="qx-title">
            <div>
              <p className="qs-kicker">
                {chosen.country} · {chosen.code}
              </p>
              <h3>{chosen.name}</h3>
              <p>{chosen.airport}</p>
            </div>
            <button className="qs-action" onClick={() => change({ to: '' })}>
              Close destination
            </button>
          </div>
          {codes.length > 1 &&
            select(
              'start',
              'Check fares from',
              choiceFrom,
              eligibleOrigins.map((c) => [c, c]),
            )}
          {best ? (
            <p className="qx-selected-price">
              <strong>{tag(best, rate)}</strong> · {best.from} → {chosen.code} ·{' '}
              {best.source} · {best.depart}
              {best.back ? ' – ' + best.back : ''} · {partyText(q)}
              {best.unit !== q.money
                ? ' · published ' + money(best.amount, best.unit)
                : ''}
            </p>
          ) : (
            <p className="qs-notice" role="status">
              {checked?.busy
                ? 'Checking prices for these dates…'
                : checked?.error
                  ? 'The fare check could not finish. Refresh to try again.'
                  : 'No matching price has been returned for this selection.'}
            </p>
          )}
          {choiceFrom && q.timing === 'specific' && q.kind === 'return' && (
            <SplitTickets values={exactValues} />
          )}
          {chosen.routes.length > 0 && (
            <p className="qx-route-facts">
              {chosen.routes
                .map(
                  (r) =>
                    r.from +
                    ' → ' +
                    r.to +
                    (r.minutes ? ' · ' + formatMinutes(r.minutes) : '') +
                    (r.airlines.length ? ' · ' + r.airlines.join(', ') : ''),
                )
                .join(' / ')}{' '}
              · Published nonstop routes
            </p>
          )}
          <div className="qx-tools">
            {q.timing === 'flexible' && !best ? (
              <button
                className="qs-submit"
                onClick={() =>
                  change({
                    timing: 'specific',
                    depart: q.depart,
                    return: q.kind === 'return' ? q.back : '',
                  })
                }
              >
                Choose travel dates
              </button>
            ) : (
              onwards && (
                <Link className="qs-submit" href={link}>
                  Compare flights and sellers ↗
                </Link>
              )
            )}
            {best && (
              <a
                className="qs-action"
                href={best.url}
                target="_blank"
                rel="noreferrer"
              >
                Open fare at {best.source} ↗
              </a>
            )}
            {best && key && (
              <button
                className="qs-action"
                onClick={() =>
                  watched
                    ? persist(watch.filter((w) => w.key !== key))
                    : persist([
                        ...watch,
                        {
                          key,
                          name: best.from + ' → ' + chosen.code,
                          href: searchLink({
                            tool: 'explore',
                            from: best.from,
                            to: chosen.code,
                            timing: 'specific',
                            kind: best.back ? 'return' : 'oneway',
                            depart: best.depart,
                            return: best.back || '',
                            adults: q.adults,
                            ages: q.ages,
                            cabin: q.cabin,
                            money: q.money,
                            stops: q.stops,
                            airline: q.airline,
                            hours: q.hours,
                            time: q.time,
                            bags: q.bags,
                            budget: q.budget,
                          }),
                          amount: best.amount,
                          unit: best.unit,
                          time: new Date().toISOString(),
                        },
                      ])
                }
              >
                {watched ? 'Remove fare watch' : 'Watch this fare'}
              </button>
            )}
            <Link
              className="qs-open"
              href={searchLink({
                tool: 'fare-calendar',
                from: best?.from || choiceFrom,
                to: chosen.code,
                depart: best?.depart || q.depart,
              })}
            >
              One-way price calendar and graph ↗
            </Link>
            <Link
              className="qs-open"
              href={searchLink({
                tool: 'hotels',
                place: chosen.name,
                ...(onwards
                  ? {
                      arrival: onwards.depart,
                      leave:
                        onwards.return ||
                        day(Date.parse(onwards.depart) + 86400000),
                    }
                  : {}),
              })}
            >
              Hotels & stays ↗
            </Link>
            <Link
              className="qs-open"
              href={searchLink({ tool: 'trip-essentials', place: chosen.name })}
            >
              Trip essentials ↗
            </Link>
            <Link
              className="qs-open"
              href={searchLink({ tool: 'place-map', place: chosen.name })}
            >
              Places to visit ↗
            </Link>
          </div>
          {chosen.fares.length > 0 && (
            <details className="qx-controls">
              <summary>Published dates for {chosen.name}</summary>
              <p>One adult · select a published trip to compare its dates.</p>
              <div className="qf-dates">
                {chosen.fares.map((f, i) => (
                  <button
                    className="qs-action"
                    key={i}
                    onClick={() =>
                      change(
                        {
                          from: f.from,
                          extra: '',
                          start: '',
                          timing: 'specific',
                          depart: f.depart,
                          return: f.back || '',
                          kind: f.back ? 'return' : 'oneway',
                          adults: '1',
                          ages: '',
                          cabin: 'economy',
                          budget: '',
                          bags: '',
                          stops: '',
                          time: '',
                          hours: '',
                          airline: '',
                        },
                        true,
                      )
                    }
                  >
                    {f.depart}
                    {f.back ? ' – ' + f.back : ''} · {money(f.amount, f.unit)} ·{' '}
                    {f.source}
                  </button>
                ))}
              </div>
            </details>
          )}
          {(brief?.guide || brief?.weather) && (
            <div className="qx-brief">
              {brief.guide?.image && (
                <a href={brief.guide.credit} target="_blank" rel="noreferrer">
                  <img
                    src={brief.guide.image}
                    alt={brief.guide.title}
                    loading="lazy"
                  />
                  <small>Photo credit · Wikimedia Commons</small>
                </a>
              )}
              <div>
                {brief.guide && (
                  <>
                    <p>{brief.guide.summary}</p>
                    <a
                      className="qs-open"
                      href={brief.guide.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Read Wikivoyage ↗
                    </a>
                  </>
                )}
                {brief.weather && (
                  <p>
                    <a
                      className="qs-open"
                      href={brief.weather.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {brief.weather.celsius} °C ·{' '}
                      {brief.weather.conditions || 'Forecast'} · MET Norway ↗
                    </a>{' '}
                    <time dateTime={brief.weather.time}>
                      {new Date(brief.weather.time).toLocaleString()}
                    </time>
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}
      {!!watch.length && (
        <details className="qx-controls">
          <summary>Watched fares ({watch.length})</summary>
          <p>Prices update when you revisit a watched search on this device.</p>
          {watch.map((w) => (
            <div key={w.key} className="qx-watch">
              <Link href={w.href}>
                {w.name} · {money(w.amount, w.unit)}
                {w.previous !== undefined
                  ? ' · previously ' + money(w.previous, w.unit)
                  : ''}
              </Link>
              <button
                onClick={() => persist(watch.filter((x) => x.key !== w.key))}
              >
                Remove
              </button>
            </div>
          ))}
        </details>
      )}
      {!!feeds.length && (
        <details className="qx-controls">
          <summary>Sources and price dates</summary>
          {feeds.map((f) => (
            <div key={f.origin.code}>
              <p>
                {f.origin.code} ·{' '}
                {f.stale ? 'Last successful check' : 'Checked'}{' '}
                {new Date(f.checkedAt).toLocaleString()}
              </p>
              {f.sources.map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                  {s.name}
                  {s.available ? '' : ' · no records returned'} ↗{' '}
                </a>
              ))}
            </div>
          ))}
          {date && (
            <p>
              Converted prices use{' '}
              <a
                href="https://frankfurter.dev/"
                target="_blank"
                rel="noreferrer"
              >
                Frankfurter reference rates
              </a>{' '}
              for {date}. Booking sites confirm the final fare.
            </p>
          )}
        </details>
      )}
    </section>
  );
}
