'use client';

import { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Download,
  Globe2,
  WandSparkles,
} from '@/components/brand/Icons';
import type { Chunk, ResearchBlock } from '@/lib/types';
import { citedBibliography } from '@/lib/searchNotes';
import { buildPrintableHtml, citedBibtex } from '@/lib/answerInsights';
import { accountStorage } from '@/lib/account/browser';

export type SavedAnswerEntry = {
  id: string;
  question: string;
  excerpt: string;
  sourceCount: number;
  savedAt: string;
};

const SAVED_ANSWERS_KEY = 'qknow_saved_answers';

function sourcesFor(chunks: Chunk[]) {
  const items = new Map<string, { url: string; title: string; host: string }>();
  for (const chunk of chunks) {
    try {
      const url = new URL(chunk.metadata.url);
      if (!['https:', 'http:'].includes(url.protocol) || items.has(url.href))
        continue;
      items.set(url.href, {
        url: url.href,
        title: chunk.metadata.title || url.hostname,
        host: url.hostname.replace(/^www\./, ''),
      });
    } catch {}
  }
  return [...items.values()];
}

function triggerDownload(filename: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const DEEP_LENSES: [string, string][] = [
  [
    'TL;DR Brief',
    'Distill this answer into an executive TL;DR: 1 headline verdict followed by 3 concise, cited bullet takeaways.',
  ],
  [
    'Comparison Table',
    'Restructure the core entities, options or findings from this answer into a clean Markdown comparison table with citations.',
  ],
  [
    'Pros, Cons & Risks',
    'Lay out the main advantages, drawbacks, trade-offs and key risks based on primary sources.',
  ],
  [
    'Counter-Arguments',
    'Steelman the strongest counter-arguments, dissenting evidence, limitations and unresolved debates around this topic.',
  ],
  [
    'Timeline',
    'Organize the key milestones, releases or events from this topic into a dated chronological timeline with citations.',
  ],
  [
    'Explain Simply',
    'Explain this answer in plain everyday language with one intuitive real-world analogy.',
  ],
  [
    'Action Checklist',
    'Turn these findings into a practical step-by-step action checklist with specific verification steps.',
  ],
  [
    'Verify Claims',
    'Audit the central factual claims in this answer against primary official or peer-reviewed sources and flag any uncertainty.',
  ],
];

export function AnswerActivity({
  started,
  blocks,
  sources,
  writing,
  text,
}: {
  started: Date | string;
  blocks: ResearchBlock[];
  sources: Chunk[];
  writing: boolean;
  text: string;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const elapsed = Math.max(
    0,
    Math.floor((now - new Date(started).getTime()) / 1000),
  );
  const steps = blocks.flatMap((b) => b.data.subSteps),
    last = steps.at(-1);
  const pages = sourcesFor([
    ...sources,
    ...steps.flatMap((s) =>
      s.type === 'reading' || s.type === 'search_results' ? s.reading : [],
    ),
  ]);
  const stage = text
    ? 'Writing the answer'
    : writing
      ? 'Preparing the answer'
      : last?.type === 'reading'
        ? 'Reading sources'
        : last?.type === 'searching'
          ? 'Searching the web'
          : last?.type === 'upload_searching'
            ? 'Searching your documents'
            : pages.length
              ? 'Reviewing sources'
              : 'Preparing your question';
  const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
  return (
    <div className="q-live-answer">
      <div>
        <span className="q-live-dot" aria-hidden="true" />
        <strong role="status">{stage}</strong>
        <small>
          {elapsed >= 60 ? Math.floor(elapsed / 60) + 'm ' : ''}
          {elapsed % 60}s{words > 0 ? ' · ' + words + ' words' : ''}
        </small>
      </div>
      {pages.length > 0 && (
        <details>
          <summary>
            {pages.length}{' '}
            {pages.length === 1 ? 'source found' : 'sources found'}
          </summary>
          <ul>
            {pages.slice(0, 10).map((p) => (
              <li key={p.url}>
                <Globe2 size={13} />
                <a href={p.url} target="_blank" rel="noreferrer">
                  {p.host} · {p.title}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function AnswerTools({
  question,
  text,
  sources,
  ask,
  disabled,
}: {
  question: string;
  text: string;
  sources: Chunk[];
  ask: (prompt: string) => void;
  disabled: boolean;
}) {
  const [panel, setPanel] = useState<'none' | 'lenses' | 'export'>('none');
  const [pinned, setPinned] = useState(false);

  const safeSlug =
    question
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .slice(0, 60) || 'answer';

  useEffect(() => {
    try {
      const raw = accountStorage.getItem(SAVED_ANSWERS_KEY);
      if (raw) {
        const list = JSON.parse(raw) as SavedAnswerEntry[];
        if (Array.isArray(list) && list.some((x) => x.question === question)) {
          setPinned(true);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [question]);

  function togglePin() {
    try {
      const raw = accountStorage.getItem(SAVED_ANSWERS_KEY);
      const list: SavedAnswerEntry[] = raw ? JSON.parse(raw) : [];
      const exists = list.some((x) => x.question === question);
      const next = exists
        ? list.filter((x) => x.question !== question)
        : [
            {
              id: Date.now().toString(36),
              question: question.slice(0, 220),
              excerpt: text
                .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
                .replace(/<citation[^>]*>\d+<\/citation>/gi, '')
                .replace(/[#*_`>]/g, '')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 220),
              sourceCount: sources.length,
              savedAt: new Date().toISOString(),
            },
            ...list.filter((x) => x.question !== question),
          ].slice(0, 25);
      accountStorage.setItem(SAVED_ANSWERS_KEY, JSON.stringify(next));
      setPinned(!exists);
    } catch {
      // ignore quota errors
    }
  }

  function downloadMarkdown() {
    const refs = sources.map((s, i) => {
      const source = sourcesFor([s])[0];
      return source
        ? '[' + (i + 1) + '] ' + source.title + ' — ' + source.url
        : '[' + (i + 1) + '] ' + (s.metadata.title || 'Attached document');
    });
    const content =
      '# ' +
      question +
      '\n\n' +
      text +
      (refs.length ? '\n\n## Sources\n\n' + refs.join('\n') : '') +
      '\n';
    triggerDownload(
      `Qknows-${safeSlug}.md`,
      content,
      'text/markdown;charset=utf-8',
    );
    setPanel('none');
  }

  function downloadPrintable() {
    const html = buildPrintableHtml(question, text, sources);
    triggerDownload(
      `Qknows-${safeSlug}.html`,
      html,
      'text/html;charset=utf-8',
    );
    setPanel('none');
  }

  function downloadJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      question,
      answer: text,
      sources: sources.map((s, idx) => ({
        index: idx + 1,
        title: s.metadata?.title || '',
        url: s.metadata?.url || '',
        publishedAt: s.metadata?.publishedAt || null,
        excerpt: s.content?.slice(0, 500) || '',
      })),
    };
    triggerDownload(
      `Qknows-${safeSlug}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    setPanel('none');
  }

  function downloadBibtex() {
    const bib = citedBibtex(text, sources);
    if (!bib) return;
    triggerDownload(
      `Qknows-${safeSlug}.bib`,
      bib,
      'application/x-bibtex;charset=utf-8',
    );
    setPanel('none');
  }

  function downloadRis() {
    const ris = citedBibliography(text, sources);
    if (!ris) return;
    triggerDownload(
      `Qknows-${safeSlug}.ris`,
      ris,
      'application/x-research-info-systems;charset=utf-8',
    );
    setPanel('none');
  }

  return (
    <div className="q-answer-extra">
      <button
        type="button"
        aria-expanded={panel === 'lenses'}
        onClick={() => setPanel(panel === 'lenses' ? 'none' : 'lenses')}
      >
        <WandSparkles size={14} />
        Deep lenses
      </button>
      <button
        type="button"
        aria-expanded={panel === 'export'}
        onClick={() => setPanel(panel === 'export' ? 'none' : 'export')}
      >
        <Download size={14} />
        Export
      </button>
      <button
        type="button"
        aria-pressed={pinned}
        onClick={togglePin}
        title={pinned ? 'Remove from pinned answers' : 'Pin answer to home canvas'}
      >
        {pinned ? <Check size={14} /> : <Bookmark size={14} />}
        {pinned ? 'Pinned' : 'Pin answer'}
      </button>

      {panel === 'lenses' && (
        <div role="group" aria-label="Transform or deepen this answer">
          {DEEP_LENSES.map(([label, prompt]) => (
            <button
              disabled={disabled}
              key={label}
              type="button"
              onClick={() => {
                setPanel('none');
                ask(
                  prompt +
                    '\n\nQuestion: ' +
                    question.slice(0, 600) +
                    '\nAnswer excerpt: ' +
                    text.slice(0, 1600),
                );
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {panel === 'export' && (
        <div role="group" aria-label="Export answer formats">
          <button type="button" onClick={downloadMarkdown}>
            Markdown (.md)
          </button>
          <button type="button" onClick={downloadPrintable}>
            Printable Report (.html / PDF)
          </button>
          <button type="button" onClick={downloadJson}>
            Structured JSON (.json)
          </button>
          {sources.length > 0 && (
            <>
              <button type="button" onClick={downloadBibtex}>
                BibTeX (.bib)
              </button>
              <button type="button" onClick={downloadRis}>
                RIS Citations (.ris)
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
