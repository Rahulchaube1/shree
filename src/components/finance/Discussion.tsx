'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { MessagesSquare } from '@/components/brand/Icons';
import { read, useMarket } from './data';
type Comment = {
  id: string;
  mine: boolean;
  text: string;
  author: string;
  createdAt: string;
  editedAt?: string;
};
type Page = { items: Comment[]; before: number | null };
export default function Discussion({
  symbol,
  article,
}: {
  symbol?: string;
  article?: string;
}) {
  const [open, setOpen] = useState(false),
    [draft, setDraft] = useState(''),
    [editing, edit] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [pages, setPages] = useState<Page[]>([]);
  const form = useId(),
    pending = useRef(false);
  const url =
    '/api/finance/comments?' +
    new URLSearchParams(
      article ? { article } : { symbol: symbol || '' },
    ).toString();
  const state = useMarket<Page>(open ? url : null, 15000);
  useEffect(() => {
    setPages([]);
    setDraft('');
    edit(null);
    setError('');
  }, [url]);
  const rows = [
    ...new Map(
      [...(state.data?.items || []), ...pages.flatMap((p) => p.items)].map(
        (c) => [c.id, c],
      ),
    ).values(),
  ];
  const before = pages.length ? pages.at(-1)?.before : state.data?.before;
  async function mutate(method: string, id: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const r = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          text: method === 'DELETE' ? undefined : draft.trim(),
        }),
      });
      if (!r.ok)
        throw new Error(
          (await r.json()).message || 'Could not save this comment.',
        );
      if (id === editing || method !== 'DELETE') {
        edit(null);
        setDraft('');
      }
      setPages([]);
      state.retry();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <details
      className="ft-discussion"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <MessagesSquare size={16} /> Discussion
      </summary>
      {open && (
        <div>
          <p className="f-caption">
            Comments are visible to signed-in Qknows members.
          </p>
          {!state.data && state.loading && (
            <p role="status">Loading comments…</p>
          )}
          {(state.error || error) && (
            <p role="alert">
              {error || state.error}{' '}
              <button onClick={state.retry}>Retry</button>
            </p>
          )}
          {state.data && !rows.length && (
            <p className="f-caption">Start the discussion.</p>
          )}
          <ul>
            {rows.map((c) => (
              <li key={c.id}>
                <strong>{c.author}</strong>{' '}
                <time dateTime={c.createdAt}>
                  {new Date(c.createdAt).toLocaleString()}
                </time>
                {c.editedAt && <small> · edited</small>}
                <p>{c.text}</p>
                {c.mine && (
                  <span className="ft-controls">
                    <button
                      disabled={busy}
                      onClick={() => {
                        edit(c.id);
                        setDraft(c.text);
                        document.getElementById(form)?.focus();
                      }}
                    >
                      Edit
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm('Delete your comment?'))
                          void mutate('DELETE', c.id);
                      }}
                    >
                      Delete
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {before && (
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const next = await read<Page>(url + '&before=' + before);
                  setPages((p) => [...p, next]);
                } catch {
                  setError('Older comments could not be loaded.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Older comments
            </button>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim())
                void mutate(
                  editing ? 'PATCH' : 'POST',
                  editing || crypto.randomUUID(),
                );
            }}
          >
            <label htmlFor={form}>
              {editing ? 'Edit your comment' : 'Add a comment'}
            </label>
            <textarea
              id={form}
              rows={2}
              value={draft}
              maxLength={1500}
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className="ft-controls">
              <button className="f-action" disabled={busy || !draft.trim()}>
                {editing ? 'Save edit' : 'Post comment'}
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={() => {
                    edit(null);
                    setDraft('');
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </details>
  );
}
