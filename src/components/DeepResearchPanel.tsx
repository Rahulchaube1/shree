'use client';

import { useId, useState, type ReactNode } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  GitBranch,
  Globe,
  Printer,
  Share2,
} from './brand/Icons';
import type { DeepReport, ResearchAssignment } from '@/lib/deepReport';
import { reportMarkdown } from '@/lib/deepReport';
import type { Chunk } from '@/lib/types';
import { validSourceLink, type SearchFilters } from '@/lib/searchNotes';
import { attachmentURL } from '@/lib/uploads/formats';

const stateNames: Record<ResearchAssignment['status'], string> = {
  queued: 'Queued',
  searching: 'Searching',
  reading: 'Reading',
  reviewing: 'Reviewing evidence',
  done: 'Finished',
  empty: 'No usable source',
};

function printReport(text: string, title: string) {
  const page = window.open('', '_blank');
  if (!page) return false;
  page.opener = null;
  const doc = page.document;
  doc.title = title;
  const style = doc.createElement('style');
  style.textContent =
    'body{font:11pt/1.5 system-ui,sans-serif;color:#202020;max-width:760px;margin:3rem auto;padding:0 2rem;overflow-wrap:anywhere} h1,h2,h3{break-after:avoid;line-height:1.25} blockquote{border-left:3px solid #ac6b42;padding-left:1em;margin-left:0} p{white-space:pre-wrap} @page{margin:18mm} @media print{body{margin:0;padding:0}button{display:none}}';
  doc.head.append(style);
  const button = doc.createElement('button');
  button.textContent = 'Print or save PDF';
  button.onclick = () => page.print();
  doc.body.append(button);
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const heading = line.match(/^(#{1,3})\s+(.+)/);
    const node = doc.createElement(
      heading
        ? 'h' + heading[1].length
        : line.startsWith('> ')
          ? 'blockquote'
          : 'p',
    );
    let content = heading
      ? heading[2]
      : line.replace(/^> /, '').replace(/^[-*] /, '• ');
    content = content.replace(/\*\*([^*]+)\*\*/g, '$1');
    if (/^https?:\/\/\S+$/.test(content) && validSourceLink(content)) {
      const a = doc.createElement('a');
      a.href = content;
      a.textContent = content;
      node.append(a);
    } else node.textContent = content;
    doc.body.append(node);
  }
  page.focus();
  page.print();
  return true;
}

export default function DeepResearchPanel({
  question,
  report,
  answer,
  sources,
  filters,
  busy,
  complete,
  failed,
  onStart,
  children,
}: {
  question: string;
  report?: DeepReport;
  answer: string;
  sources: Chunk[];
  filters?: SearchFilters;
  busy: boolean;
  complete: boolean;
  failed: boolean;
  onStart: (q: string) => void;
  children?: ReactNode;
}) {
  const [draft, setDraft] = useState(question);
  const [refine, setRefine] = useState(false);
  const [notice, setNotice] = useState('');
  const id = useId();
  const finished =
    report?.tasks.filter((t) => t.status === 'done' || t.status === 'empty')
      .length || 0;
  const searchScope = [
    filters?.domains.join(', '),
    filters &&
      filters.period !== 'any' &&
      {
        day: 'Past 24 hours',
        week: 'Past week',
        month: 'Past month',
        year: 'Past year',
      }[filters.period],
  ]
    .filter(Boolean)
    .join(' · ');
  async function share() {
    if (!report || !answer.trim()) return;
    const text = reportMarkdown(question, answer, report, sources);
    const title = 'Qknows · ' + question.slice(0, 90);
    try {
      const file = new File([text], 'Qknows-research.md', {
        type: 'text/markdown',
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title, files: [file] });
        return;
      }
      if (navigator.share && navigator.canShare?.({ title, text })) {
        await navigator.share({ title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setNotice('Report and sources copied.');
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        setNotice(
          'Sharing is unavailable here. Download the report to share it.',
        );
    }
  }
  function exportReport(print: boolean) {
    if (!report || !answer.trim()) return;
    const text = reportMarkdown(question, answer, report, sources);
    if (print) {
      setNotice(
        printReport(text, 'Qknows · ' + question.slice(0, 90))
          ? ''
          : 'Allow the print window to open, or download the report.',
      );
      return;
    }
    const link = document.createElement('a'),
      url = URL.createObjectURL(
        new Blob([text], { type: 'text/markdown;charset=utf-8' }),
      );
    link.href = url;
    link.download =
      'Qknows-research-' +
      (report.finishedAt || report.startedAt).slice(0, 10) +
      '.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const form = (
    <form
      className="q-deep-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && draft.trim()) onStart(draft.trim());
      }}
    >
      <label htmlFor={id}>Research question</label>
      <textarea
        id={id}
        rows={2}
        value={draft}
        maxLength={24000}
        onChange={(e) => setDraft(e.target.value)}
        required
      />
      {searchScope && <small>Search scope · {searchScope}</small>}
      <button
        className="q-deep-primary"
        type="submit"
        disabled={busy || !draft.trim()}
      >
        <Compass size={16} />
        Start deep research
      </button>
    </form>
  );
  if (!report)
    return (
      <section className="q-deep-panel">
        <header>
          <Compass size={23} />
          <h3>Deep Research</h3>
        </header>
        <p>
          Investigate a question from several angles and get a report with the
          original sources and gaps in the evidence.
        </p>
        {form}
      </section>
    );
  const active = report.phase !== 'ready';
  const headline = failed
    ? 'Research paused'
    : report.phase === 'planning'
      ? 'Planning the investigation'
      : report.phase === 'reviewing'
        ? 'Checking source coverage'
        : report.phase === 'researching'
          ? 'Research in progress'
          : complete
            ? 'Research report'
            : 'Preparing the report';
  return (
    <section className="q-deep-panel" aria-label="Deep Research report">
      <header>
        <Compass size={24} />
        <div>
          <h3>{headline}</h3>
          <small role="status">
            {report.tasks.length
              ? finished +
                ' of ' +
                report.tasks.length +
                ' assignments finished'
              : 'Preparing assignments'}
          </small>
        </div>
      </header>
      {report.tasks.length > 0 && (
        <div className="q-deep-metrics">
          <span>
            <GitBranch size={15} />
            <b>{report.tasks.length}</b>{' '}
            {report.tasks.length === 1 ? 'researcher' : 'researchers'}
          </span>
          <span>
            <Globe size={15} />
            <b>{report.searches}</b>{' '}
            {report.searches === 1 ? 'search request' : 'search requests'}
          </span>
          <span>
            <BookOpen size={15} />
            <b>{report.pagesRead}</b>{' '}
            {report.plan === 'documents'
              ? 'documents read'
              : report.pagesRead === 1
                ? 'original page read'
                : 'original pages read'}
          </span>
        </div>
      )}
      {searchScope && <small>Search scope · {searchScope}</small>}
      <div className="q-deep-assignments">
        {report.tasks.map((task) => {
          const source = task.excerpt && validSourceLink(task.excerpt.url);
          return (
            <details key={task.id}>
              <summary>
                <span className="q-deep-dot" data-state={task.status} />
                <strong>{task.title}</strong>
                <small>{stateNames[task.status]}</small>
              </summary>
              <div>
                <p>{task.question}</p>
                {!!task.collections?.length && (
                  <small>
                    Collections ·{' '}
                    {task.collections
                      .map(
                        (c) =>
                          ({
                            web: 'Web',
                            academic: 'Academic',
                            news: 'News',
                            discussions: 'Community',
                          })[c] || c,
                      )
                      .join(', ')}
                  </small>
                )}
                {task.queries.length > 0 && (
                  <>
                    <h4>Searches performed</h4>
                    <ul>
                      {task.queries.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                  </>
                )}
                {source && task.excerpt && (
                  <>
                    <h4>
                      {source.startsWith('file_id:')
                        ? 'From the attached document'
                        : task.excerpt.original
                          ? 'From the original page'
                          : 'Search excerpt'}
                    </h4>
                    <blockquote>{task.excerpt.text}</blockquote>
                    <a
                      href={attachmentURL(source)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {sources.find((s) => s.metadata.url === source)?.metadata
                        .title ||
                        (source.startsWith('file_id:')
                          ? 'Open document'
                          : new URL(source).hostname)}
                    </a>
                  </>
                )}
                {sources.length > 0 && task.sources.length > 0 && (
                  <div className="q-deep-links">
                    <h4>Sources consulted</h4>
                    {task.sources.map((url) => {
                      const href = validSourceLink(url);
                      if (!href) return null;
                      const i = sources.findIndex(
                        (s) => s.metadata.url === url,
                      );
                      if (i < 0) return null;
                      const shared = report.tasks.filter((t) =>
                        t.sources.includes(url),
                      ).length;
                      return (
                        <a
                          key={url}
                          href={attachmentURL(href)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          [{i + 1}] {sources[i].metadata.title || 'Open source'}
                          {shared > 1 && (
                            <small> · Used by {shared} assignments</small>
                          )}
                        </a>
                      );
                    })}
                  </div>
                )}
                {task.status === 'empty' && (
                  <p>No usable evidence was retrieved for this assignment.</p>
                )}
              </div>
            </details>
          );
        })}
      </div>
      {report.gaps.length > 0 && (
        <div className="q-deep-gaps">
          <h4>Evidence limits</h4>
          <ul>
            {report.gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </div>
      )}
      {!active && children && <div className="q-deep-answer">{children}</div>}
      {complete && answer.trim() && (
        <div className="q-deep-actions">
          <button type="button" onClick={share}>
            <Share2 size={15} />
            Share report
          </button>
          <button type="button" onClick={() => exportReport(false)}>
            <Download size={15} />
            Download report
          </button>
          <button type="button" onClick={() => exportReport(true)}>
            <Printer size={15} />
            Print / PDF
          </button>
          <button
            type="button"
            disabled={busy}
            aria-expanded={refine}
            onClick={() => setRefine(!refine)}
          >
            {refine ? 'Close question editor' : 'Refine question'}
          </button>
        </div>
      )}
      {notice && <small role="status">{notice}</small>}
      {refine && form}
    </section>
  );
}
