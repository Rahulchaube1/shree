'use client';

import { useEffect, useState } from 'react';
import { Download, Globe2, WandSparkles } from '@/components/brand/Icons';
import type { Chunk, ResearchBlock } from '@/lib/types';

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
  const [open, setOpen] = useState(false);
  function download() {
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
    const url = URL.createObjectURL(
      new Blob([content], { type: 'text/markdown;charset=utf-8' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download =
      'Qknows-' +
      (question
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .trim()
        .slice(0, 60) || 'answer') +
      '.md';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="q-answer-extra">
      <button type="button" onClick={download}>
        <Download size={14} />
        Download answer
      </button>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <WandSparkles size={14} />
        Explore this answer
      </button>
      {open && (
        <div>
          {[
            ['Summarize', 'Summarize this answer in three short points.'],
            [
              'Explain simply',
              'Explain this answer in everyday language with one example.',
            ],
            [
              'Check the evidence',
              'Check the central claims in this answer against primary sources and flag uncertainty.',
            ],
          ].map(([label, prompt]) => (
            <button
              disabled={disabled}
              key={label}
              onClick={() => {
                setOpen(false);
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
    </div>
  );
}
