'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Compare,
  Download,
  MessageSquareText,
} from '@/components/brand/Icons';
import {
  bibtexText,
  recordMarkdown,
  recordQuestion,
  citationText,
  csv,
  type RecordItem,
  type Results,
} from '@/lib/sectors/types';

import SourceCheck from './SourceCheck';
import { AirlineLogo } from './travel/Fares';
import Discussion from '../finance/Discussion';
import { SaveSearch } from './Saved';
import { SourceLogo, VerifiedBadge } from './SourceBadge';
import ResultsInsights, { type ActiveFacet } from './ResultsInsights';
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function ExportResults({ data, name }: { data: Results; name: string }) {
  function saveCsv() {
    const s = data.series;
    if (s?.points.length)
      download(
        name + '.csv',
        csv([
          [
            'Date or period',
            s.name,
            s.unit ? 'Unit' : '',
            'Source',
            'Source URL',
          ],
          ...s.points.map((p) => [p.time, p.value, s.unit, s.source, s.url]),
        ]),
        'text/csv;charset=utf-8',
      );
    else {
      const labels = [
        ...new Set(data.items.flatMap((p) => p.facts.map((f) => f.label))),
      ];
      download(
        name + '.csv',
        csv([
          ['Title', 'Source', 'Source URL', 'Source date', ...labels],
          ...data.items.map((p) => [
            p.title,
            p.source,
            p.url,
            p.date || '',
            ...labels.map(
              (l) => p.facts.find((f) => f.label === l)?.value || '',
            ),
          ]),
        ]),
        'text/csv;charset=utf-8',
      );
    }
  }
  function saveJson() {
    download(
      name + '.json',
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          checkedAt: data.checkedAt,
          series: data.series || null,
          items: data.items,
        },
        null,
        2,
      ),
      'application/json;charset=utf-8',
    );
  }
  function saveMarkdown() {
    const sections = [
      `# ${name} — Qknows Verified Export`,
      data.checkedAt ? `Source checked: ${data.checkedAt}` : '',
      '',
    ];
    if (data.series?.points.length) {
      const s = data.series;
      sections.push(
        `## ${s.name}${s.unit ? ` (${s.unit})` : ''}`,
        `Source: [${s.source}](${s.url})`,
        '',
        '| Period | Value |',
        '| --- | ---: |',
        ...s.points.map((p) => `| ${p.time} | ${p.value} |`),
        '',
      );
    }
    for (const item of data.items) {
      sections.push(recordMarkdown(item), '');
    }
    download(
      name + '.md',
      sections.filter((line, i, arr) => line !== '' || arr[i - 1] !== '').join('\n'),
      'text/markdown;charset=utf-8',
    );
  }
  return (
    <div className="qs-export-group" role="group" aria-label="Export results">
      <button type="button" className="qs-action" onClick={saveCsv}>
        <Download size={15} />
        CSV
      </button>
      <button type="button" className="qs-action" onClick={saveJson}>
        JSON
      </button>
      <button type="button" className="qs-action" onClick={saveMarkdown}>
        Markdown
      </button>
    </div>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => {
      d?.close();
    };
  }, []);
  return (
    <dialog
      className="qs-modal"
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="qs-modal-inner">
        <div className="qs-line">
          <h2>{title}</h2>
          <button className="qs-action" onClick={close}>
            Close
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Original({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a
      className="qs-action"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <span aria-hidden="true">↗</span>
    </a>
  );
}
export function Details({
  p,
  close,
  endpoint,
  allowCheck = true,
}: {
  p: RecordItem;
  close: () => void;
  endpoint?: string;
  allowCheck?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const path = endpoint?.replace(/^\/api/, '');
  const sector = path?.split('?')[0].split('/').at(-1);
  let tracker = '';
  const number = p.title.match(/^([A-Z\d]{2})\s*(\d{1,4}[A-Z]?)(?=\s|$)/)?.[0];
  if (
    sector === 'travel' &&
    number &&
    p.carrier &&
    !endpoint?.includes('tool=flight-status')
  ) {
    let day = p.fare?.departure || p.date;
    if (endpoint?.includes('tool=airport-board')) {
      const params = new URL(p.url).searchParams;
      const year = params.get('year'),
        month = params.get('month'),
        date = params.get('date');
      day =
        year && month && date
          ? [year, month.padStart(2, '0'), date.padStart(2, '0')].join('-')
          : undefined;
    }
    if (day && /^\d{4}-\d{2}-\d{2}$/.test(day))
      tracker =
        '/sectors/travel?' +
        new URLSearchParams({ tool: 'flight-status', flight: number, day });
  }
  return (
    <Modal title="Record details" close={close}>
      <p className="qs-attribution qs-publisher-row">
        {p.carrier ? (
          <AirlineLogo airline={p.carrier} />
        ) : (
          <SourceLogo url={p.url} source={p.source} size={18} />
        )}
        <span>{p.source}</span>
        <VerifiedBadge
          url={p.url}
          source={p.source}
          checkable={!!p.snapshot}
        />
      </p>
      <h3 className="qs-modal-title">{p.title}</h3>
      {p.date && (
        <p className="qs-muted">
          {p.dateLabel || 'Source date'} · {p.date}
        </p>
      )}
      {p.image && (
        <img
          className="qs-detail-photo"
          src={p.image}
          alt=""
          referrerPolicy="no-referrer"
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      )}
      {p.flight && (
        <section className="qf-itinerary" aria-label="Flight itinerary">
          {[p.flight.outbound, p.flight.inbound].map((leg, i) =>
            leg?.segments?.length ? (
              <div key={i}>
                <h4>{i ? 'Return' : 'Outbound'} itinerary</h4>
                <ol>
                  {leg.segments.map((segment, j) => (
                    <li key={j}>
                      <b>
                        {segment.from} → {segment.to}
                      </b>{' '}
                      {segment.number}
                      {segment.departs && (
                        <span>
                          {segment.departs.replace('T', ' ')}
                          {segment.arrives &&
                            ' → ' + segment.arrives.replace('T', ' ')}{' '}
                          · local airport times
                        </span>
                      )}
                      {segment.operatedBy && (
                        <span>Operated by {segment.operatedBy}</span>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null,
          )}
          {p.flight.cabin && <p>Cabin · {p.flight.cabin}</p>}
        </section>
      )}
      {p.description && <p className="qs-description">{p.description}</p>}
      <dl className="qs-facts">
        {p.facts.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
      {endpoint && allowCheck && (
        <SourceCheck
          item={p}
          endpoint={endpoint}
          key={p.id + String(p.snapshot)}
        />
      )}
      <div className="qs-tools">
        <Original url={p.url}>Open original source</Original>
        {tracker && (
          <a className="qs-action" href={tracker}>
            Track this flight
          </a>
        )}
        {path && sector && (
          <SaveSearch
            item={{
              href: path + '&record=' + p.id,
              label: p.title,
              sector,
              original: p.url,
              date: p.date,
            }}
          />
        )}
        <a
          className="qs-action"
          href={'/?' + new URLSearchParams({ q: recordQuestion(p) })}
        >
          <MessageSquareText size={17} />
          Ask Qknows
        </a>
        <button
          type="button"
          className="qs-action"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(recordMarkdown(p));
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              // ignore clipboard denial
            }
          }}
        >
          {copied ? 'Copied Markdown' : 'Copy Markdown'}
        </button>
        {p.citation && (
          <>
            <button
              className="qs-action"
              onClick={() =>
                download(
                  p.id + '.ris',
                  citationText(p),
                  'application/x-research-info-systems',
                )
              }
            >
              <Download size={16} />
              Export RIS
            </button>
            <button
              className="qs-action"
              onClick={() =>
                download(
                  p.id + '.bib',
                  bibtexText(p),
                  'application/x-bibtex;charset=utf-8',
                )
              }
            >
              <Download size={16} />
              Export BibTeX
            </button>
          </>
        )}
      </div>
      {sector === 'travel' && endpoint?.includes('tool=travel-stories') && (
        <Discussion article={p.url} />
      )}
      {!!p.links?.length && (
        <div className="qs-related">
          {p.links.map((l, i) => (
            <Original key={l.url + i} url={l.url}>
              {l.name}
            </Original>
          ))}
        </div>
      )}
    </Modal>
  );
}
function Comparison({
  items,
  close,
}: {
  items: RecordItem[];
  close: () => void;
}) {
  const [diffOnly, setDiffOnly] = useState(false);
  const labels = [
    ...new Set(items.flatMap((p) => p.facts.map((f) => f.label))),
  ];
  const allRows = ['Source', 'Source date', ...labels].map((label) => {
    const values = items.map(
      (p) =>
        (label === 'Source'
          ? p.source
          : label === 'Source date'
            ? p.date
            : p.facts.find((f) => f.label === label)?.value) || '—',
    );
    const differs = new Set(values).size > 1;
    return { label, values, differs };
  });
  const rows = diffOnly ? allRows.filter((r) => r.differs) : allRows;
  return (
    <Modal title="Compare records" close={close}>
      <div className="qs-compare-bar">
        <label className="qs-compare-toggle">
          <input
            type="checkbox"
            checked={diffOnly}
            onChange={(e) => setDiffOnly(e.target.checked)}
          />
          Only show differences
        </label>
        <button
          type="button"
          className="qs-action"
          onClick={() =>
            download(
              'sector-comparison.csv',
              csv([
                ['Field', ...items.map((p) => p.title)],
                ['URL', ...items.map((p) => p.url)],
                ...allRows.map((r) => [r.label, ...r.values]),
              ]),
              'text/csv;charset=utf-8',
            )
          }
        >
          <Download size={16} />
          Export comparison CSV
        </button>
      </div>
      <div className="qs-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Field</th>
              {items.map((p) => (
                <th key={p.id}>
                  <a href={p.url} target="_blank" rel="noreferrer">
                    {p.title} ↗
                  </a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className={r.differs ? 'qs-diff-row' : ''}>
                <th>{r.label}</th>
                {r.values.map((val, idx) => (
                  <td key={items[idx].id}>{val}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
export default function Records({
  items,
  endpoint,
  allowCheck,
  recordId,
}: {
  items: RecordItem[];
  endpoint: string;
  allowCheck: boolean;
  recordId: string | null;
}) {
  const [detail, show] = useState<RecordItem | null>(null),
    [selected, set] = useState<RecordItem[]>([]),
    [comparison, compare] = useState(false),
    [limit, extend] = useState(12);
  const [filter, setFilter] = useState(''),
    [order, setOrder] = useState('source'),
    [facet, setFacet] = useState<ActiveFacet>(null);
  const opened = useRef<string | null>(null);
  const linked = recordId ? items.find((p) => p.id === recordId) : undefined;
  useEffect(() => {
    setFacet(null);
  }, [items]);
  useEffect(() => {
    if (!recordId) {
      opened.current = null;
      return;
    }
    if (linked && opened.current !== recordId) {
      opened.current = recordId;
      show(linked);
    }
  }, [linked, recordId]);
  function closeRecord() {
    show(null);
    if (recordId) {
      const url = new URL(window.location.href);
      url.searchParams.delete('record');
      window.history.replaceState(null, '', url.pathname + url.search);
    }
  }
  const term = filter.trim().toLowerCase();
  const shown = items.filter(
    (p) =>
      (!facet ||
        p.facts.some(
          (f) => f.label === facet.label && f.value === facet.value,
        )) &&
      (!term ||
        [
          p.title,
          p.description,
          p.source,
          p.date,
          ...p.facts.map((f) => f.label + ' ' + f.value),
        ]
          .join(' ')
          .toLowerCase()
          .includes(term)),
  );
  if (order === 'title') shown.sort((a, b) => a.title.localeCompare(b.title));
  else if (order === 'date-desc')
    shown.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  else if (order === 'date-asc')
    shown.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const chosen = selected.map((x) => x.id);
  const hasDates = items.some((p) => p.date);
  return (
    <>
      {recordId && !linked && (
        <p className="qs-notice" role="status">
          The saved record is outside the current results. Its publisher link is
          available under Saved records.
        </p>
      )}
      <ResultsInsights
        items={items}
        onSelect={(p) => show(p)}
        activeFacet={facet}
        onToggleFacet={(f) => {
          setFacet(f);
          extend(12);
        }}
      />
      <div className="qs-refine">
        <label>
          Filter these records
          <input
            type="search"
            value={filter}
            placeholder="Title, fact or source"
            onChange={(e) => {
              setFilter(e.target.value);
              extend(12);
            }}
          />
        </label>
        <label>
          Order
          <select value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="source">Publisher order</option>
            {hasDates && <option value="date-desc">Newest date first</option>}
            {hasDates && <option value="date-asc">Oldest date first</option>}
            <option value="title">Title A–Z</option>
          </select>
        </label>
      </div>
      <div className="qs-records-bar">
        <span>
          {shown.length}{' '}
          {term || facet ? 'of ' + items.length + ' ' : ''}{' '}
          {items.length === 1 ? 'record' : 'records'}
        </span>
        <button
          type="button"
          className="qs-action"
          disabled={selected.length < 2}
          onClick={() => compare(true)}
        >
          <Compare size={17} />
          Compare{selected.length > 0 ? ' (' + selected.length + '/4)' : ''}
        </button>
      </div>
      {!shown.length && (
        <p className="qs-empty">
          No loaded records match this filter.{' '}
          <button
            className="qs-action"
            onClick={() => {
              setFilter('');
              setFacet(null);
            }}
          >
            Clear filter
          </button>
        </p>
      )}
      <ul className="qs-records">
        {shown.slice(0, limit).map((p) => (
          <li key={p.id} className="qs-record">
            <article>
              <div className="qs-record-top">
                {p.carrier ? (
                  <AirlineLogo airline={p.carrier} />
                ) : (
                  <SourceLogo url={p.url} source={p.source} size={17} />
                )}
                <span className="qs-attribution">{p.source}</span>
                <VerifiedBadge
                  url={p.url}
                  source={p.source}
                  compact
                  checkable={!!p.snapshot}
                />
                {p.status === 'in-play' && (
                  <span className="qs-inplay">In play</span>
                )}
              </div>
              <div className="qs-record-body">
                <div>
                  <h3>
                    <button type="button" onClick={() => show(p)}>
                      {p.title}
                    </button>
                  </h3>
                  {p.date && (
                    <p className="qs-datestamp">
                      {p.dateLabel || 'Source date'} · {p.date}
                    </p>
                  )}
                  {p.description && (
                    <p className="qs-excerpt">{p.description}</p>
                  )}
                  <dl className="qs-preview-facts">
                    {p.facts.slice(0, 3).map((f) => (
                      <div key={f.label}>
                        <dt>{f.label}</dt>
                        <dd>{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                {p.image && (
                  <img
                    src={p.image}
                    width="120"
                    height="90"
                    loading="lazy"
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={(e) => (e.currentTarget.hidden = true)}
                  />
                )}
              </div>
              <div className="qs-row-actions">
                <button onClick={() => show(p)}>
                  View details <ArrowRight size={14} />
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={chosen.includes(p.id)}
                    disabled={!chosen.includes(p.id) && selected.length === 4}
                    aria-label={'Compare ' + p.title}
                    onChange={(e) =>
                      set(
                        e.target.checked
                          ? [...selected, p]
                          : selected.filter((s) => s.id !== p.id),
                      )
                    }
                  />
                  Compare
                </label>
              </div>
            </article>
          </li>
        ))}
      </ul>
      {limit < shown.length && (
        <button
          type="button"
          className="qs-action qs-load"
          onClick={() => extend(limit + 12)}
        >
          Show more records
        </button>
      )}
      {detail && (
        <Details
          p={detail}
          endpoint={endpoint}
          allowCheck={allowCheck}
          close={closeRecord}
        />
      )}
      {comparison && (
        <Comparison items={selected} close={() => compare(false)} />
      )}
    </>
  );
}
