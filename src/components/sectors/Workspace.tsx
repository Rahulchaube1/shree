'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { RefreshCw, Share2, Search } from '@/components/brand/Icons';
import {
  defaultValue,
  groups,
  sectors,
  type Sector,
  type Mode,
} from '@/lib/sectors/catalog';
import type { Results } from '@/lib/sectors/types';
import Records, { ExportResults } from './Records';
import { SaveSearch } from './Saved';
import Chart from './Chart';

type Load = { key: string; data?: Results; error?: string; busy: boolean };
function useRecords(endpoint: string, seconds: number) {
  const [state, setState] = useState<Load>({ key: '', busy: true }),
    [nonce, setNonce] = useState(0);
  useEffect(() => {
    let disposed = false,
      controller: AbortController | null = null;
    async function run() {
      if (controller || disposed) return;
      controller = new AbortController();
      setState((prev) => ({
        key: endpoint,
        data: prev.key === endpoint ? prev.data : undefined,
        busy: true,
      }));
      try {
        const r = await fetch(endpoint, {
            signal: controller.signal,
            cache: 'no-store',
          }),
          data = await r.json();
        if (!r.ok || !Array.isArray(data.items))
          throw Error(data.message || 'Records could not be loaded.');
        if (!disposed) setState({ key: endpoint, data, busy: false });
      } catch (e) {
        if (!disposed)
          setState((prev) => ({
            key: endpoint,
            data: prev.key === endpoint ? prev.data : undefined,
            error:
              e instanceof Error ? e.message : 'The source is unavailable.',
            busy: false,
          }));
      } finally {
        controller = null;
      }
    }
    void run();
    const timer = seconds
      ? window.setInterval(() => {
          if (!document.hidden) void run();
        }, seconds * 1000)
      : undefined;
    const visible = () => {
      if (!document.hidden && seconds) void run();
    };
    document.addEventListener('visibilitychange', visible);
    return () => {
      disposed = true;
      controller?.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [endpoint, seconds, nonce]);
  return {
    state:
      state.key === endpoint ? state : ({ key: endpoint, busy: true } as Load),
    refresh: () => setNonce((i) => i + 1),
  };
}
function Form({
  mode,
  values,
  submit,
}: {
  mode: Mode;
  values: Record<string, string>;
  submit: (p: URLSearchParams) => void;
}) {
  if (!mode.fields.length) return null;
  return (
    <form
      className="qs-query"
      aria-label={mode.label + ' search'}
      onSubmit={(e) => {
        e.preventDefault();
        const vals = new FormData(e.currentTarget),
          params = new URLSearchParams({ tool: mode.id });
        for (const f of mode.fields)
          params.set(f.key, String(vals.get(f.key) || '').trim());
        submit(params);
      }}
    >
      {mode.fields.map((f) => (
        <label key={f.key} className={f.kind === 'text' ? 'qs-input-grow' : ''}>
          {f.label}
          {f.options ? (
            <select name={f.key} defaultValue={values[f.key]}>
              {Object.entries(f.options).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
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
              maxLength={
                f.kind === 'airport'
                  ? 3
                  : f.kind === 'country' || f.key === 'region'
                    ? 2
                    : 120
              }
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
  const mode = s.modes.find((m) => m.id === params.get('tool')) || s.modes[0];
  const values = Object.fromEntries(
    mode.fields.map((f) => [f.key, params.get(f.key) ?? defaultValue(f)]),
  );
  const canon = new URLSearchParams({ tool: mode.id, ...values }).toString(),
    href = base + '?' + canon,
    endpoint = '/api' + href;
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
  };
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
      </div>
      <header className="qs-desk-header">
        <div>
          <p className="qs-kicker">{s.group}</p>
          <h1>{s.name}</h1>
          <p>{s.summary}</p>
        </div>
        <img
          src={'/brand/qknows/icons/' + s.icon + '.webp'}
          width="76"
          height="76"
          alt=""
        />
      </header>
      <nav className="qs-modes" aria-label={s.name + ' tools'}>
        {s.modes.map((m) => (
          <Link
            key={m.id}
            prefetch={false}
            href={base + '?tool=' + m.id}
            scroll={false}
            aria-current={m.id === mode.id ? 'page' : undefined}
          >
            {m.label}
          </Link>
        ))}
      </nav>
      <section className="qs-searchpanel">
        <h2>{mode.label}</h2>
        <p className="qs-muted">{mode.note}</p>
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
      <section className="qs-results" aria-label={mode.label + ' results'}>
        <div className="qs-line qs-source-line">
          <div>
            <strong>{mode.source}</strong>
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
        {data?.series && (
          <Chart key={'chart:' + endpoint} series={data.series} />
        )}
        {data &&
          (data.items.length ? (
            <Records key={'records:' + endpoint} items={data.items} />
          ) : (
            <div className="qs-empty">
              <h3>No matching records</h3>
              <p>Try another search or select a different tool above.</p>
            </div>
          ))}
      </section>
    </div>
  );
}
