'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Bookmark,
  BookOpen,
  ExternalLink,
  MessageSquareText,
  X,
} from '@/components/brand/Icons';
import SourceReceipt from '@/components/SourceReceipt';
import {
  cleanKey,
  names,
  topics,
  type Article,
  type Profile,
  type View,
  type Choice,
  reasons,
} from '@/lib/discover/model';

export type Edit =
  | { kind: Choice; value: string; on: boolean; article?: Article }
  | { kind: 'preferences'; activity?: boolean; edition?: Profile['edition'] };
export type Change = (value: Edit) => Promise<boolean>;
export const absolute = (s: string) =>
  new Date(s).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
export function Time({ value }: { value: string | null }) {
  if (!value) return null;
  const mins = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(value)) / 60000),
  );
  return (
    <time dateTime={value} title={absolute(value)}>
      {mins < 1
        ? 'Just published'
        : mins < 60
          ? mins + 'm ago'
          : mins < 1440
            ? Math.floor(mins / 60) + 'h ago'
            : new Date(value).toLocaleDateString(undefined, {
                day: 'numeric',
                month: 'short',
              })}
    </time>
  );
}
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const previous = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="dq-dialog"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="dq-dialog-head">
        <h2>{title}</h2>
        <button
          type="button"
          className="dq-icon"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Photo({ url, lead = false }: { url: string; lead?: boolean }) {
  const [failed, setFailed] = useState('');
  const [loaded, setLoaded] = useState('');
  if (!url || failed === url) return null;
  return (
    <img
      className="dq-photo"
      data-ready={loaded === url}
      onLoad={() => setLoaded(url)}
      src={url}
      alt=""
      loading={lead ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(url)}
    />
  );
}
const external = { target: '_blank', rel: 'noopener noreferrer' } as const;
export function Story({
  a,
  lead,
  view,
  p,
  change,
  busy,
  open,
}: {
  a: Article;
  lead: boolean;
  view: View;
  p: Profile;
  change: Change;
  busy: boolean;
  open: () => void;
}) {
  const count = names(a).length,
    saved = p.saved.some((s) => s.id === a.id),
    why = view === 'for-you' || view === 'following' ? reasons(a, p)[0] : null;
  return (
    <article
      className={
        'dq-story' +
        (lead ? ' dq-lead' : '') +
        (a.thumbnail ? ' dq-illustrated' : '')
      }
      data-article={a.id}
    >
      {a.thumbnail && <Photo url={a.thumbnail} lead={lead} />}
      <div className="dq-story-text">
        <div className="dq-by">
          <b>{a.source}</b>
          <span aria-hidden="true">·</span>
          <Time value={a.publishedAt} />
        </div>
        <h3>
          <a href={a.url} {...external}>
            {a.title}
          </a>
        </h3>
        {lead && a.content && <p className="dq-excerpt">{a.content}</p>}
        {lead && !a.content && a.related.length > 0 && (
          <div className="dq-also">
            Also covered by{' '}
            {names(a)
              .filter((n) => n !== a.source)
              .slice(0, 3)
              .join(', ') || a.source}
          </div>
        )}
        {why && <p className="dq-reason">{why}</p>}
        <div className="dq-story-actions">
          <button onClick={open}>
            <BookOpen size={16} />
            {count > 1 ? 'Compare ' + count + ' outlets' : 'Story details'}
          </button>
          <button
            aria-label={(saved ? 'Unsave ' : 'Save ') + a.title}
            title={saved ? 'Remove from saved' : 'Save for later'}
            aria-pressed={saved}
            disabled={busy}
            onClick={() =>
              change({
                kind: 'save',
                value: a.id,
                on: !saved,
                article: saved ? undefined : a,
              })
            }
          >
            <Bookmark size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}
export function Coverage({
  a,
  p,
  view,
  busy,
  change,
  close,
}: {
  a: Article;
  p: Profile;
  view: View;
  busy: boolean;
  change: Change;
  close: () => void;
}) {
  const reports = [a, ...a.related].sort(
    (x, y) =>
      (Date.parse(y.publishedAt || '') || 0) -
      (Date.parse(x.publishedAt || '') || 0),
  );
  const followed = (source: string) =>
    p.outlets.some((o) => cleanKey(o) === cleanKey(source));
  const why = reasons(a, p);
  const question =
    'Read the linked news reports and explain what happened. When an original report is accessible, quote one short passage and cite it. Attribute differing accounts, identify open questions, and say which reports you could access.';
  let prompt = question;
  for (const r of [a, ...reports.filter((r) => r.url !== a.url)].slice(0, 3)) {
    const headline = r.source + ' — ' + r.title;
    const full = prompt + '\n' + headline + ' ' + r.url;
    if (new URLSearchParams({ q: full }).toString().length <= 7000)
      prompt = full;
    else if (
      new URLSearchParams({ q: prompt + '\n' + headline }).toString().length <=
      7000
    )
      prompt += '\n' + headline;
  }
  const ask = '/?' + new URLSearchParams({ q: prompt }).toString();
  return (
    <Dialog title="Story coverage" onClose={close}>
      <div className="dq-kicker">{topics[a.topic]}</div>
      <h3 className="dq-detail-title">{a.title}</h3>
      {a.content && <p className="dq-excerpt">{a.content}</p>}
      <div className="dq-detail-tools">
        <a className="dq-button" href={ask}>
          <MessageSquareText size={18} />
          Ask Qknows about this story
        </a>
        <button
          className="dq-button"
          disabled={busy}
          onClick={() =>
            change({
              kind: 'save',
              value: a.id,
              on: !p.saved.some((s) => s.id === a.id),
              article: a,
            })
          }
        >
          <Bookmark size={17} />
          {p.saved.some((s) => s.id === a.id)
            ? 'Remove from saved'
            : 'Save story'}
        </button>
      </div>
      {a.via === 'publisher' && a.checkedAt && (
        <SourceReceipt
          evidence={{
            label: 'Publisher verified',
            detail:
              'Qknows found this article in the publisher’s feed and matched the article’s web address to that publisher.',
            period: '',
            checkedAt: a.checkedAt,
            sources: [
              { name: 'Publisher feed', url: a.feedUrl },
              { name: a.source, url: a.url },
            ],
          }}
        />
      )}
      <h4>Reports on this story</h4>
      <ol className="dq-reports">
        {reports.map((r) => (
          <li key={r.url}>
            <div className="dq-by">
              <b>{r.source}</b>
              {r.publishedAt && (
                <time dateTime={r.publishedAt}>{absolute(r.publishedAt)}</time>
              )}
            </div>
            <a href={r.url} {...external}>
              {r.title} <ExternalLink size={14} />
            </a>
          </li>
        ))}
      </ol>
      <h4>Publishers</h4>
      <div className="dq-chips">
        {names(a).map((s) => (
          <button
            key={s}
            className="dq-chip"
            disabled={busy}
            aria-pressed={followed(s)}
            onClick={() =>
              change({ kind: 'outlet', value: s, on: !followed(s) })
            }
          >
            {followed(s) ? 'Following ' : 'Follow '}
            {s}
          </button>
        ))}
      </div>
      <h4>Why this story appears</h4>
      <p className="dq-note">
        {view === 'saved'
          ? 'You saved this story to your reading list.'
          : (view === 'for-you' || view === 'following') && why.length
            ? why.join(' · ')
            : view === 'local'
              ? 'This report appeared in the news results for your selected area.'
              : view === 'fact-checks'
                ? 'This report comes from a fact-checking publisher’s own feed.'
                : 'This report appeared in the selected edition or topic feed.'}
      </p>
      {(view === 'for-you' || view === 'following') && (
        <div className="dq-detail-tools">
          <button
            className="dq-button"
            disabled={busy}
            onClick={async () => {
              if (await change({ kind: 'hide', value: a.id, on: true }))
                close();
            }}
          >
            Hide this story
          </button>
          <button
            className="dq-button"
            disabled={busy}
            onClick={async () => {
              if (await change({ kind: 'mute', value: a.source, on: true }))
                close();
            }}
          >
            Mute {a.source}
          </button>
        </div>
      )}
    </Dialog>
  );
}
