'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Share2, Search } from '@/components/brand/Icons';
import {
  fieldValues,
  travelPresets,
  groups,
  sectors,
  type Sector,
  type Mode,
} from '@/lib/sectors/catalog';
import { useRecords } from './useRecords';
import Overview from './Overview';
import Mortgage from './Mortgage';
import Records, { ExportResults } from './Records';
import { SaveSearch } from './Saved';
import Chart from './Chart';
import dynamic from 'next/dynamic';
import AirportField from './travel/AirportField';
import Fares from './travel/Fares';
import DestinationTime from './travel/DestinationTime';
import FlightResults from './travel/FlightResults';
import ExploreFlights from './travel/ExploreFlights';
import { fareKeys } from '@/lib/sectors/travel/compare';
import { SourceLogo, VerifiedBadge } from './SourceBadge';
const TravelMap = dynamic(() => import('./travel/TravelMap'), { ssr: false });

function Form({
  mode,
  values,
  submit,
}: {
  mode: Mode;
  values: Record<string, string>;
  submit: (p: URLSearchParams) => void;
}) {
  const [network, setNetwork] = useState(values.network || '');
  if (!mode.fields.length) return null;
  return (
    <form
      className="qs-query"
      data-tool={mode.id}
      aria-label={mode.label + ' search'}
      onSubmit={(e) => {
        e.preventDefault();
        const vals = new FormData(e.currentTarget),
          params = new URLSearchParams({ tool: mode.id });
        for (const f of mode.fields)
          params.set(
            f.key,
            String(vals.get(f.key) ?? values[f.key] ?? '').trim(),
          );
        submit(params);
      }}
    >
      {mode.fields
        .filter(
          (f) =>
            mode.id !== 'ground-tickets' ||
            f.key !== 'vehicle' ||
            network === 'regio',
        )
        .map((f) => (
          <label
            key={f.key}
            className={f.kind === 'text' ? 'qs-input-grow' : ''}
          >
            {f.label}
            {f.options ? (
              <select
                name={f.key}
                defaultValue={values[f.key]}
                onChange={(e) => {
                  if (f.key !== 'network') return;
                  const next = e.currentTarget.value,
                    form = e.currentTarget.form;
                  const prior = travelPresets(mode.id, network);
                  for (const [key, value] of Object.entries(
                    travelPresets(mode.id, next),
                  )) {
                    const input = form?.elements.namedItem(key);
                    if (
                      input instanceof HTMLInputElement &&
                      (!input.value || input.value === prior[key])
                    )
                      input.value = value;
                  }
                  setNetwork(next);
                }}
              >
                {Object.entries(f.options).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            ) : f.kind === 'airport' ? (
              <AirportField name={f.key} value={values[f.key]} />
            ) : (
              <input
                name={f.key}
                type={
                  f.kind === 'date'
                    ? 'date'
                    : f.kind === 'year'
                      ? 'number'
                      : 'text'
                }
                maxLength={f.kind === 'country' || f.key === 'region' ? 2 : 120}
                min={f.kind === 'year' ? 1984 : undefined}
                required={f.required}
                defaultValue={values[f.key]}
                autoComplete="off"
                spellCheck={f.kind === 'text'}
              />
            )}
          </label>
        ))}
      <button type="submit" className="qs-submit">
        <Search size={17} />
        Search
      </button>
    </form>
  );
}
export default function Workspace({ sector: s }: { sector: Sector }) {
  const router = useRouter(),
    params = useSearchParams(),
    base = '/sectors/' + s.slug;
  const tabs = useRef<HTMLElement>(null);
  const tool = params.get('tool');
  useEffect(() => {
    const nav = tabs.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    const edge = active.getBoundingClientRect(),
      frame = nav.getBoundingClientRect();
    if (edge.left < frame.left || edge.right > frame.right)
      nav.scrollLeft += edge.left - frame.left - 8;
  }, [tool, s.slug]);
  const mode = s.modes.find((m) => m.id === params.get('tool')) || s.modes[0];
  return (
    <div className="qs-page qs-workspace">
      <div className="qs-breadcrumb">
        <Link href="/sectors">Sectors</Link>
        <span aria-hidden="true">/</span>
        <select
          aria-label="Switch sector"
          value={s.slug}
          onChange={(e) => router.push('/sectors/' + e.target.value)}
        >
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {sectors
                .filter((x) => x.group === g)
                .map((x) => (
                  <option key={x.slug} value={x.slug}>
                    {x.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        {s.slug === 'travel' && (
          <select
            className="qt-tool-picker"
            aria-label="Choose a travel tool"
            value={params.get('tool') || ''}
            onChange={(e) =>
              router.push(
                base + (e.target.value ? '?tool=' + e.target.value : ''),
              )
            }
          >
            <option value="">All travel tools</option>
            {s.modes.map((m) => (
              <option value={m.id} key={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        )}
      </div>
      <header className="qs-desk-header">
        <div>
          <p className="qs-kicker">{s.group}</p>
          <h1>{s.name}</h1>
          <p>{s.summary}</p>
        </div>
        <img
          src={'/brand/qknows/sectors/' + s.slug + '-icon.webp'}
          width="76"
          height="76"
          alt=""
        />
      </header>
      <nav ref={tabs} className="qs-modes" aria-label={s.name + ' tools'}>
        <Link
          href={base}
          scroll={false}
          aria-current={
            !s.modes.some((m) => m.id === params.get('tool'))
              ? 'page'
              : undefined
          }
        >
          Overview
        </Link>
        {s.modes.map((m) => (
          <Link
            key={m.id}
            prefetch={false}
            href={base + '?tool=' + m.id}
            scroll={false}
            aria-current={m.id === params.get('tool') ? 'page' : undefined}
          >
            {m.label}
          </Link>
        ))}
      </nav>
      {params.get('tool') &&
      s.modes.some((m) => m.id === params.get('tool')) ? (
        mode.id === 'explore' ? (
          <ExploreFlights />
        ) : (
          <Tool key={s.slug + mode.id} s={s} base={base} mode={mode} />
        )
      ) : (
        <Overview key={s.slug} sector={s} />
      )}
    </div>
  );
}
function Tool({ s, base, mode }: { s: Sector; base: string; mode: Mode }) {
  const params = useSearchParams();
  const values = fieldValues(mode, new URLSearchParams(params.toString()));
  const canon = new URLSearchParams({ tool: mode.id, ...values }).toString(),
    endpoint = '/api' + base + '?' + canon;
  const shareParams = new URLSearchParams(canon);
  if (mode.id === 'flights')
    for (const key of fareKeys) {
      const value = params.get(key);
      if (value) shareParams.set(key, value);
    }
  const href = base + '?' + shareParams;
  const { state, refresh } = useRecords(endpoint, mode.refresh);
  const [shared, setShared] = useState('');
  useEffect(() => setShared(''), [href]);
  const data = state.data;
  const saveLabel = [
    s.name,
    mode.label,
    ...mode.fields
      .filter((f) => values[f.key])
      .slice(0, 2)
      .map((f) => f.options?.[values[f.key]] || values[f.key]),
  ].join(' · ');
  const stamp = data?.checkedAt && Date.parse(data.checkedAt);
  const change = (p: URLSearchParams) => {
    if (p.toString() === canon) refresh();
    else window.history.pushState(null, '', base + '?' + p.toString());
    if (mode.id === 'flights')
      requestAnimationFrame(() =>
        document
          .getElementById('tool-results')
          ?.scrollIntoView({ block: 'start' }),
      );
  };
  return (
    <>
      <section className="qs-searchpanel">
        <h2>{mode.label}</h2>
        <p className="qs-muted">{mode.note}</p>
        {mode.id === 'airtraffic' && (
          <Link className="qs-open" href={base + '?tool=airport-board'}>
            Open airport arrivals and departures ↗
          </Link>
        )}
        {mode.id === 'flights' && (
          <Link
            className="qs-open qx-entry"
            href={
              base +
              '?' +
              new URLSearchParams({
                tool: 'explore',
                from: values.from,
                to: values.to,
                timing: 'specific',
                kind: values.return ? 'return' : 'oneway',
                depart: values.depart,
                return: values.return || '',
                adults: values.adults || '1',
                ages: values.ages || '',
                cabin: values.cabin || 'economy',
              })
            }
          >
            Explore destinations on the map ↗
          </Link>
        )}
        <Form key={canon} mode={mode} values={values} submit={change} />
      </section>
      <div className="qs-tools">
        <SaveSearch item={{ href, label: saveLabel, sector: s.slug }} />
        <button
          className="qs-action"
          type="button"
          onClick={async () => {
            const url = window.location.origin + href;
            try {
              await navigator.clipboard.writeText(url);
              setShared('Copied');
            } catch {
              setShared(url);
            }
          }}
        >
          <Share2 size={16} />
          {shared === 'Copied' ? 'Link copied' : 'Share search'}
        </button>
        {data && data.items.length > 0 && (
          <ExportResults data={data} name={s.slug + '-' + mode.id} />
        )}
      </div>
      {shared && shared !== 'Copied' && (
        <label className="qs-share">
          Search link
          <input readOnly value={shared} onFocus={(e) => e.target.select()} />
        </label>
      )}
      <section
        id="tool-results"
        className="qs-results"
        aria-label={mode.label + ' results'}
      >
        <div className="qs-line qs-source-line">
          <div className="qs-publisher-row">
            <SourceLogo source={mode.source} size={18} />
            <strong>{mode.source}</strong>
            <VerifiedBadge source={mode.source} />
            {typeof stamp === 'number' && Number.isFinite(stamp) && (
              <span>
                Checked{' '}
                <time dateTime={data!.checkedAt}>
                  {new Date(stamp).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </time>
              </span>
            )}
            {mode.refresh > 0 && (
              <span>
                Checks every{' '}
                {mode.refresh < 60
                  ? mode.refresh + 's'
                  : Math.round(mode.refresh / 60) + ' min'}{' '}
                while open
              </span>
            )}
          </div>
          <button
            className="qs-action"
            type="button"
            disabled={state.busy}
            onClick={refresh}
          >
            <RefreshCw size={16} />
            {state.busy ? 'Checking…' : 'Refresh'}
          </button>
        </div>
        {state.error && (
          <div className="qs-notice" role="alert">
            {state.error} {data && 'Showing the last successful results.'}
          </div>
        )}
        {data?.stale && (
          <div className="qs-notice" role="status">
            A source could not be refreshed. Previously retrieved records are
            shown with their source dates.
          </div>
        )}
        {data?.notice && <p className="qs-notice">{data.notice}</p>}
        {data?.more && (
          <Link className="qs-action" href={data.more}>
            Open broadcast players ↗
          </Link>
        )}
        {state.busy && !data && (
          <p className="qs-loading" role="status">
            Retrieving records from {mode.source}…
          </p>
        )}
        {s.slug === 'travel' && data && (
          <>
            {mode.id === 'flights' ? (
              <FlightResults
                key={endpoint}
                data={data}
                values={values}
                endpoint={endpoint}
                allowCheck={!state.error && !data.stale}
              />
            ) : (
              <Fares
                items={data.items}
                mode={mode.id}
                values={values}
                endpoint={endpoint}
                allowCheck={!state.error && !data.stale}
              />
            )}
            {data.localZone && <DestinationTime zone={data.localZone} />}
            {data.map && <TravelMap key={'map:' + endpoint} data={data.map} />}
            {mode.id === 'flights' && !!data.resources?.length && (
              <h3>Search booking sites directly</h3>
            )}
            {!!data.resources?.length && (
              <nav className="qt-resources" aria-label="Travel providers">
                {data.resources.map((l) => (
                  <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
                    {l.name} ↗
                  </a>
                ))}
              </nav>
            )}
          </>
        )}
        {data?.series && (
          <Chart
            key={'chart:' + endpoint}
            series={data.series}
            forecast={[
              'air-quality',
              'forecast',
              'uv-extremes',
              'marine-forecast',
              'river-discharge',
              'agro-weather',
              'carbon-intensity',
            ].includes(mode.id)}
          />
        )}
        {mode.id === 'mortgages' && (
          <Mortgage
            years={values.series === 'MORTGAGE15US' ? 15 : 30}
            benchmark={data?.series?.points.at(-1)?.value}
          />
        )}
        {mode.id === 'flights' && data?.items.some((p) => !p.fare) && (
          <h3>Airport details and route schedules</h3>
        )}
        {data &&
          (data.items.length ? (
            <Records
              key={'records:' + endpoint}
              items={
                mode.id === 'flights'
                  ? data.items.filter((p) => !p.fare)
                  : data.items
              }
              endpoint={endpoint}
              allowCheck={!state.error && !data.stale}
              recordId={params.get('record')}
            />
          ) : (
            <div className="qs-empty">
              <h3>No matching records</h3>
              <p>Try another search or select a different tool above.</p>
            </div>
          ))}
      </section>
    </>
  );
}
