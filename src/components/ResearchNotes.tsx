'use client';

import { useId, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Search, ChevronDown } from './brand/Icons';
import {
  citedSourceIds,
  sourceCounts,
  citedBibliography,
  citedPassages,
  validSourceLink,
  type PassageStatus,
  type SearchFilters,
} from '@/lib/searchNotes';
import { attachmentURL } from '@/lib/uploads/formats';
import type { Chunk } from '@/lib/types';
import SourceReceipt from './SourceReceipt';
import { useChat } from '@/lib/hooks/useChat';
import { defaultFilters } from '@/lib/searchNotes';
import { TrustTierBadge } from './EvidenceVerifier';

import { citedBibtex } from '@/lib/answerInsights';
import { classifySourceTrust, type SourceTrustTier } from '@/lib/trustScore';

const formatTime = (v: string) =>
  new Date(v).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
function SourceDetail({
  source,
  index,
  cited,
}: {
  source: Chunk;
  index: number;
  cited: boolean;
}) {
  const [check, setCheck] = useState<{
    status: PassageStatus;
    checkedAt: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const meta = source.metadata;
  const href = validSourceLink(meta.url);
  if (!href) return null;
  const file = href.startsWith('file_id://');
  const host = file
    ? 'Attached document'
    : new URL(href).hostname.replace(/^www\./, '');
  const original =
    typeof meta.sourcePassage === 'string' ? meta.sourcePassage : '';
  const text = (original || source.content || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 650);
  const checkedAt =
    check?.status === 'matched'
      ? check.checkedAt
      : !check && original
        ? meta.retrievedAt
        : '';
  async function recheck() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/chat/source-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: href, passage: text }),
      });
      if (res.status === 429) {
        setError('Please wait a minute before checking another source.');
        return;
      }
      if (!res.ok) throw Error();
      setCheck(await res.json());
    } catch {
      setError('The check could not finish. Try again.');
    } finally {
      setBusy(false);
    }
  }
  const publication = meta.publishedAt;
  const published =
    typeof publication === 'string' &&
    publication &&
    !Number.isNaN(Date.parse(publication));
  return (
    <article className="q-reference">
      <div className="q-reference-line">
        <span className="q-ref-number">{index}</span>
        {!file && (
          <img
            src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${encodeURIComponent(href)}`}
            width={14}
            height={14}
            alt=""
            className="rounded-sm shrink-0 bg-white"
          />
        )}
        <span>{host}</span>
        <TrustTierBadge url={href} compact />
        <span>{cited ? 'Cited in answer' : 'Retrieved'}</span>
        {meta.access === 'snippet' && <span>Search excerpt</span>}
      </div>
      <a
        className="q-reference-title"
        href={attachmentURL(href)}
        target="_blank"
        rel="noreferrer"
      >
        {meta.title || host}
        <ExternalLink size={13} />
      </a>
      {published && (
        <small>
          Published{' '}
          <time dateTime={publication}>
            {/^\d{4}$/.test(publication)
              ? publication
              : new Date(publication).toLocaleDateString(undefined, {
                  dateStyle: 'medium',
                  timeZone: 'UTC',
                })}
          </time>
        </small>
      )}
      {!checkedAt &&
        typeof meta.retrievedAt === 'string' &&
        Number.isFinite(Date.parse(meta.retrievedAt)) && (
          <small>
            Retrieved{' '}
            <time dateTime={meta.retrievedAt}>
              {formatTime(meta.retrievedAt)}
            </time>
          </small>
        )}
      {text && <p className="q-reference-excerpt">{text}</p>}
      {file && original && <small>Passage from your attached document</small>}
      {checkedAt && !file && (
        <SourceReceipt
          evidence={{
            label: 'Passage located',
            detail:
              'This passage matched the text retrieved from this page at the time shown.',
            period: null,
            checkedAt,
            sources: [{ url: href, name: host }],
          }}
        />
      )}
      <div className="q-reference-check">
        {!file && href.startsWith('https://') && text.length >= 24 && (
          <button type="button" onClick={recheck} disabled={busy}>
            {busy
              ? 'Checking page…'
              : checkedAt || check
                ? 'Recheck passage'
                : 'Check wording on page'}
          </button>
        )}
        {check && check.status !== 'matched' && (
          <small role="status">
            {check.status === 'missing'
              ? 'This wording was not found on the current page.'
              : 'The original page could not be read.'}{' '}
            · {formatTime(check.checkedAt)}
          </small>
        )}
        {error && <small role="alert">{error}</small>}
      </div>
    </article>
  );
}

const TIER_LABELS: Record<SourceTrustTier, string> = {
  academic: 'Academic',
  official: 'Primary Ref',
  editorial: 'Editorial',
  community: 'Community',
  web: 'Web',
};

export function SourceExplorer({
  sources,
  text,
  question,
}: {
  sources: Chunk[];
  text: string;
  question: string;
}) {
  const [filter, setFilter] = useState<'all' | 'cited' | 'read'>('all');
  const [tierFilter, setTierFilter] = useState<SourceTrustTier | 'all'>('all');
  const { sendMessage, loading } = useChat();
  const [pair, setPair] = useState<string[]>([]);
  const distinct = [
    ...new Set(
      sources
        .map((s) => validSourceLink(s.metadata.url))
        .filter((url): url is string => !!url?.startsWith('https://')),
    ),
  ];
  const first = pair[0] || distinct[0];
  const second =
    pair[1] && pair[1] !== first
      ? pair[1]
      : distinct.find((url) => url !== first);
  const titleFor = (url: string) =>
    sources.find((s) => validSourceLink(s.metadata.url) === url)?.metadata
      .title || url;
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(5);
  const refs = useMemo(
    () => new Set(citedSourceIds(text, sources)),
    [text, sources],
  );
  const tierCounts = useMemo(() => {
    const counts: Record<SourceTrustTier, number> = {
      academic: 0,
      official: 0,
      editorial: 0,
      community: 0,
      web: 0,
    };
    for (const s of sources) {
      const href = validSourceLink(s.metadata?.url);
      if (!href) continue;
      counts[classifySourceTrust(href).tier]++;
    }
    return counts;
  }, [sources]);

  function exportReferences(format: 'ris' | 'bib') {
    const data =
      format === 'bib'
        ? citedBibtex(text, sources)
        : citedBibliography(text, sources);
    if (!data) return;
    const url = URL.createObjectURL(
      new Blob([data], {
        type:
          format === 'bib'
            ? 'application/x-bibtex;charset=utf-8'
            : 'application/x-research-info-systems;charset=utf-8',
      }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download =
      format === 'bib'
        ? 'Qknows-cited-sources.bib'
        : 'Qknows-cited-sources.ris';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const entries = sources
    .map((source, i) => ({ source, id: i + 1 }))
    .filter(({ source, id }) => {
      const href = validSourceLink(source.metadata?.url);
      if (!href) return false;
      return (
        (filter !== 'cited' || refs.has(id)) &&
        (filter !== 'read' || source.metadata.sourcePassage) &&
        (tierFilter === 'all' ||
          classifySourceTrust(href).tier === tierFilter) &&
        (!query ||
          [source.metadata.title, source.metadata.url, source.content].some(
            (v) =>
              String(v || '')
                .toLocaleLowerCase()
                .includes(query.toLocaleLowerCase().trim()),
          ))
      );
    });
  return (
    <div className="q-source-explorer">
      <div className="q-tier-filter-bar" role="group" aria-label="Filter sources by authority tier">
        <button
          type="button"
          className={tierFilter === 'all' ? 'q-tier-active' : ''}
          aria-pressed={tierFilter === 'all'}
          onClick={() => {
            setTierFilter('all');
            setLimit(5);
          }}
        >
          All ({sources.length})
        </button>
        {(Object.keys(tierCounts) as SourceTrustTier[])
          .filter((t) => tierCounts[t] > 0)
          .map((t) => (
            <button
              key={t}
              type="button"
              className={tierFilter === t ? 'q-tier-active' : ''}
              aria-pressed={tierFilter === t}
              onClick={() => {
                setTierFilter(tierFilter === t ? 'all' : t);
                setLimit(5);
              }}
            >
              {(t === 'academic' || t === 'official') && (
                <img
                  src="/brand/qknows/verified.webp"
                  width={11}
                  height={11}
                  alt=""
                />
              )}
              {TIER_LABELS[t]} ({tierCounts[t]})
            </button>
          ))}
      </div>
      <div className="q-reference-filters">
        <label>
          <Search size={14} />
          <input
            type="search"
            placeholder="Find a source or passage"
            aria-label="Find a source or passage"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(5);
            }}
          />
        </label>
        <select
          aria-label="Filter references"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as typeof filter);
            setLimit(5);
          }}
        >
          <option value="all">All sources</option>
          <option value="cited">Cited in answer</option>
          <option value="read">Page text read</option>
        </select>
        {refs.size > 0 && (
          <>
            <button
              type="button"
              className="q-notes-action"
              onClick={() => exportReferences('ris')}
            >
              Export .ris
            </button>
            <button
              type="button"
              className="q-notes-action"
              onClick={() => exportReferences('bib')}
            >
              Export .bib
            </button>
          </>
        )}
      </div>
      {distinct.length >= 2 && (
        <details className="q-compare-pages">
          <summary>Compare two original pages</summary>
          <div>
            {[first, second].map((value, i) => (
              <label key={i}>
                {i === 0 ? 'First source' : 'Second source'}
                <select
                  aria-label={i === 0 ? 'First source' : 'Second source'}
                  value={value}
                  onChange={(e) => {
                    if (i === 0)
                      setPair([
                        e.target.value,
                        second === e.target.value ? first : second || '',
                      ]);
                    else setPair([first, e.target.value]);
                  }}
                >
                  {distinct
                    .filter((url) => i === 0 || url !== first)
                    .map((url) => (
                      <option key={url} value={url}>
                        {titleFor(url)}
                      </option>
                    ))}
                </select>
              </label>
            ))}
            <button
              className="q-notes-action"
              type="button"
              disabled={loading || !first || !second}
              onClick={() =>
                void sendMessage(
                  [
                    'Compare the evidence from these two pages.',
                    question
                      .replace(/https?:\/\/\S+/g, '')
                      .trim()
                      .slice(0, 300),
                    'Cite each page separately, explain where their findings agree or differ, and say if either page could not be read.',
                    first,
                    second,
                  ]
                    .filter(Boolean)
                    .join('\n'),
                  undefined,
                  false,
                  undefined,
                  { mode: 'quality', filters: defaultFilters },
                )
              }
            >
              Compare these pages
            </button>
          </div>
        </details>
      )}
      {entries.slice(0, limit).map(({ source, id }) => (
        <SourceDetail
          key={id + '-' + source.metadata.url}
          source={source}
          index={id}
          cited={refs.has(id)}
        />
      ))}
      {!entries.length && <p role="status">No sources match this selection.</p>}
      {entries.length > limit && (
        <button
          type="button"
          className="q-notes-action"
          onClick={() => setLimit((n) => n + 5)}
        >
          Show more sources ({entries.length - limit})
        </button>
      )}
    </div>
  );
}

export default function ResearchNotes({
  question,
  text,
  sources,
  settings,
  investigate,
  disabled,
}: {
  text: string;
  sources: Chunk[];
  question: string;
  settings?: { mode: string; filters: SearchFilters };
  investigate: () => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'claims' | 'sources'>('claims');
  const [more, setMore] = useState(false);
  const id = useId();
  const ids = useMemo(() => citedSourceIds(text, sources), [text, sources]);
  const claims = useMemo(() => citedPassages(text, sources), [text, sources]);
  const { total, cited, read } = sourceCounts(sources, ids);
  const period = settings?.filters.period;
  const scope = [
    settings?.filters.domains.join(', '),
    period &&
      period !== 'any' &&
      {
        day: 'past 24 hours',
        week: 'past 7 days',
        month: 'past 30 days',
        year: 'past year',
      }[period],
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <section className="q-notes" aria-label="Research notes">
      <div className="q-notes-head">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <BookOpen size={19} />
          <span>
            <strong>Research notes</strong>
            <small>
              {cited} of {total} {total === 1 ? 'source' : 'sources'} cited
              {read > 0 &&
                ' · ' + read + (read === 1 ? ' page read' : ' pages read')}
            </small>
          </span>
          <ChevronDown size={14} />
        </button>
        <button
          type="button"
          className="q-notes-action"
          onClick={investigate}
          disabled={disabled}
        >
          {settings?.mode === 'quality'
            ? 'Research again'
            : 'Research in depth'}
        </button>
      </div>
      {open && (
        <div id={id} className="q-notes-body">
          {scope && <small>Search scope · {scope}</small>}
          <div className="q-notes-views" aria-label="Evidence views">
            <button
              type="button"
              aria-pressed={tab === 'claims'}
              onClick={() => setTab('claims')}
            >
              Cited passages
            </button>
            <button
              type="button"
              aria-pressed={tab === 'sources'}
              onClick={() => setTab('sources')}
            >
              Source library
            </button>
          </div>
          {tab === 'sources' ? (
            <SourceExplorer question={question} sources={sources} text={text} />
          ) : (
            <>
              {!claims.length && (
                <p>The answer has no numbered passages linked to a source.</p>
              )}
              {claims.slice(0, more ? undefined : 4).map((claim, i) => (
                <div key={i} className="q-cited-passage">
                  <p>{claim.text}</p>
                  <div>
                    {claim.sourceIds.map((j) => {
                      const s = sources[j - 1],
                        url = validSourceLink(s.metadata.url);
                      return (
                        url && (
                          <a
                            key={j}
                            href={attachmentURL(url)}
                            title={s.metadata.title}
                            target="_blank"
                            rel="noreferrer"
                          >
                            [{j}]{' '}
                            {url.startsWith('file_id:')
                              ? s.metadata.title || 'Document'
                              : new URL(url).hostname.replace(/^www\./, '')}
                          </a>
                        )
                      );
                    })}
                  </div>
                </div>
              ))}
              {claims.length > 4 && (
                <button
                  className="q-notes-action"
                  type="button"
                  onClick={() => setMore(!more)}
                >
                  {more
                    ? 'Show fewer passages'
                    : 'Show all ' + claims.length + ' cited passages'}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
