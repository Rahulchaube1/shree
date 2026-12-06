'use client';
import Link from 'next/link';
import { useState } from 'react';
import { type Sector, type Mode, defaultValue } from '@/lib/sectors/catalog';
import { desks } from '@/lib/sectors/desks';
import type { RecordItem } from '@/lib/sectors/types';
import { ArrowRight, ExternalLink, RefreshCw } from '@/components/brand/Icons';
import { useRecords } from './useRecords';
import { Details } from './Records';
import Chart from './Chart';
import SourceCheck from './SourceCheck';
import Mortgage from './Mortgage';
import Planner from './travel/Planner';
import Discussion from '../finance/Discussion';
import { SavedList } from './Saved';
import { SourceLogo, VerifiedBadge } from './SourceBadge';
import SectorIntelligence from './SectorIntelligence';
import SectorLab from './SectorLab';
import SectorPlaybooks from './SectorPlaybooks';
import SectorNotes from './SectorNotes';

function searchPath(s: Sector, m: Mode, values: Record<string, string> = {}) {
  const p = new URLSearchParams({
    tool: m.id,
    ...Object.fromEntries(m.fields.map((f) => [f.key, defaultValue(f)])),
    ...values,
  });
  return '/sectors/' + s.slug + '?' + p;
}
function RecordDate({ item }: { item: RecordItem }) {
  return item.date ? (
    <span>
      {item.dateLabel || 'Published'} · <time>{item.date}</time>
    </span>
  ) : null;
}
function Checked({ at, stale }: { at?: string; stale?: boolean }) {
  return at ? (
    <span className="qs-checked">
      {stale ? 'Last successful check' : 'Source checked'}{' '}
      <time dateTime={at}>
        {new Date(at).toLocaleString(undefined, {
          dateStyle: 'medium',
          timeStyle: 'short',
        })}
      </time>
    </span>
  ) : null;
}
function SupportingPanel({ sector, mode }: { sector: Sector; mode: Mode }) {
  const href = searchPath(sector, mode),
    endpoint = '/api' + href,
    { state, refresh } = useRecords(endpoint, mode.refresh || 300);
  const [selected, select] = useState<RecordItem | null>(null);
  const data = state.data;
  return (
    <section className="qs-digest">
      <div className="qs-digest-head">
        <h3>
          <Link href={href}>{mode.label}</Link>
        </h3>
        <Link
          className="qs-arrow-link"
          aria-label={'Explore ' + mode.label}
          href={href}
        >
          <ArrowRight size={18} />
        </Link>
      </div>
      <p className="qs-publisher qs-publisher-row">
        <SourceLogo source={mode.source} size={16} />
        <span>{mode.source}</span>
        <VerifiedBadge source={mode.source} compact />
      </p>
      {state.error && (
        <p className="qs-notice" role="status">
          {state.error} <button onClick={refresh}>Retry</button>
        </p>
      )}
      {state.busy && !data && !state.error && (
        <p className="qs-loading" role="status">
          Loading {mode.label.toLowerCase()}…
        </p>
      )}
      {data && (
        <>
          <ul>
            {data.items.slice(0, 3).map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => select(p)}>
                  {p.title}
                </button>
                <small>
                  <RecordDate item={p} />
                </small>
                {p.facts[0] && (
                  <small>
                    {p.facts[0].label} · {p.facts[0].value}
                  </small>
                )}
              </li>
            ))}
          </ul>
          {!data.items.length && (
            <p className="qs-muted">No records match this search.</p>
          )}
          <Checked at={data.checkedAt} stale={data.stale || !!state.error} />
        </>
      )}
      {selected && (
        <Details
          p={selected}
          endpoint={endpoint}
          allowCheck={!state.error && !data?.stale}
          close={() => select(null)}
        />
      )}
    </section>
  );
}
export default function Overview({ sector: s }: { sector: Sector }) {
  const guide = desks[s.slug],
    m = guide.feature,
    href = searchPath(s, m),
    endpoint = '/api' + href;
  const { state, refresh } = useRecords(endpoint, m.refresh || 300),
    data = state.data,
    lead = data?.items[0];
  const [selected, select] = useState<RecordItem | null>(null);
  return (
    <div className="qs-overview">
      <div className="qs-overview-main">
        {s.slug === 'travel' ? (
          <Planner />
        ) : (
          <section className="qs-lead" aria-label={m.label}>
            <div className="qs-lead-copy">
              <div className="qs-publisher qs-publisher-row">
                <SourceLogo source={m.source} size={18} />
                <span>{m.source}</span>
                <VerifiedBadge source={m.source} />
              </div>
              <h2>{m.label}</h2>
              <p className="qs-lead-note">{m.note}</p>
              <Link className="qs-open" href={href}>
                Explore {m.label.toLowerCase()} <ArrowRight size={16} />
              </Link>
            </div>
            <img
              className="qs-illustration"
              src={'/brand/qknows/sectors/' + s.slug + '-scene.webp'}
              alt=""
              width="480"
              height="480"
              fetchPriority="high"
            />
          </section>
        )}
        <section className="qs-brief" aria-label="Featured source record">
          <div className="qs-digest-head">
            <h3>
              {s.slug === 'travel' ? 'Destination advisory' : 'From the source'}
            </h3>
            <button
              type="button"
              className="qs-refresh"
              disabled={state.busy}
              onClick={refresh}
              aria-label="Refresh featured records"
            >
              <RefreshCw size={16} />
            </button>
          </div>
          {state.error && (
            <p className="qs-notice" role="alert">
              {state.error}
              {data && ' Showing the previous response.'}
            </p>
          )}
          {state.busy && !data && (
            <p className="qs-loading" role="status">
              Reading {m.source}…
            </p>
          )}
          {data?.stale && (
            <p className="qs-notice">
              The publisher could not be refreshed. This is the last successful
              response.
            </p>
          )}
          {lead ? (
            <>
              <div className="qs-publisher-row qs-brief-source">
                <SourceLogo url={lead.url} source={lead.source} size={18} />
                <span>{lead.source}</span>
                <VerifiedBadge
                  url={lead.url}
                  source={lead.source}
                  checkable={!!lead.snapshot}
                />
              </div>
              <button
                className="qs-brief-title"
                type="button"
                onClick={() => select(lead)}
              >
                {lead.title}
              </button>
              <div className="qs-record-time">
                <RecordDate item={lead} />
              </div>
              {lead.image && (
                <img
                  className="qs-brief-photo"
                  src={lead.image}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              )}
              {lead.description && (
                <p className="qs-abstract">{lead.description}</p>
              )}
              <dl className="qs-key-figures">
                {lead.facts.slice(0, 3).map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="qs-brief-actions">
                <button
                  className="qs-action"
                  type="button"
                  onClick={() => select(lead)}
                >
                  View full record <ArrowRight size={14} />
                </button>
                <a href={lead.url} target="_blank" rel="noopener noreferrer">
                  Original source <ExternalLink size={13} />
                </a>
              </div>
              {!state.error && !data?.stale && (
                <SourceCheck
                  key={lead.id + lead.snapshot}
                  endpoint={endpoint}
                  item={lead}
                />
              )}
            </>
          ) : (
            data && (
              <p className="qs-muted">
                The source returned no matching records.{' '}
                <Link href={href}>Change the search</Link>
              </p>
            )
          )}
          <Checked at={data?.checkedAt} stale={data?.stale || !!state.error} />
        </section>
        {data?.series && (
          <Chart series={data.series} forecast={m.id === 'air-quality'} />
        )}
        {s.slug === 'real-estate' && (
          <Mortgage benchmark={data?.series?.points.at(-1)?.value} />
        )}
        <div className="qs-digests">
          {guide.companions.map((id) => (
            <SupportingPanel
              key={id}
              sector={s}
              mode={s.modes.find((x) => x.id === id)!}
            />
          ))}
        </div>
        <SectorLab slug={s.slug} />
        <SectorIntelligence sector={s} />
        <SectorPlaybooks sector={s} />
      </div>
      <aside className="qs-rail" aria-label={s.name + ' research guide'}>
        <section>
          <h2>Source guide</h2>
          <p className="qs-scope">{guide.scope}</p>
          <p>{guide.read}</p>
          <a href={guide.reference} target="_blank" rel="noopener noreferrer">
            Publisher guidance <ExternalLink size={13} />
          </a>
        </section>
        <section>
          <h2>Research shortcuts</h2>
          {guide.shortcuts.map((q) => (
            <Link
              className="qs-shortcut"
              key={q.label}
              href={searchPath(s, m, q.values)}
            >
              {q.label}
              <ArrowRight size={15} />
            </Link>
          ))}
          {(guide.deepShortcuts || []).map((q) => {
            const target = s.modes.find((x) => x.id === q.tool);
            if (!target) return null;
            return (
              <Link
                className="qs-shortcut"
                key={q.tool + q.label}
                href={searchPath(s, target, q.values)}
              >
                {q.label}
                <ArrowRight size={15} />
              </Link>
            );
          })}
          {guide.companions.map((id) => {
            const tool = s.modes.find((x) => x.id === id)!;
            return (
              <Link className="qs-shortcut" key={id} href={searchPath(s, tool)}>
                {tool.label}
                <ArrowRight size={15} />
              </Link>
            );
          })}
        </section>
        {s.slug === 'travel' && (
          <section className="qt-community">
            <h2>Traveller posts</h2>
            <p>Share a route tip or ask another traveller about a journey.</p>
            <Discussion article="https://qknow.everestqai.com/sectors/travel" />
          </section>
        )}
        <SectorNotes slug={s.slug} name={s.name} />
        <SavedList sector={s.slug} />
        <section className="qs-coverage">
          <h2>Explore this sector ({s.modes.length} tools)</h2>
          {s.modes.map((tool) => (
            <Link key={tool.id} href={searchPath(s, tool)}>
              <div className="qs-coverage-row">
                <SourceLogo source={tool.source} size={16} />
                <strong>{tool.label}</strong>
              </div>
              <span>{tool.source}</span>
            </Link>
          ))}
        </section>
      </aside>
      {selected && (
        <Details
          p={selected}
          endpoint={endpoint}
          allowCheck={!state.error && !data?.stale}
          close={() => select(null)}
        />
      )}
    </div>
  );
}
