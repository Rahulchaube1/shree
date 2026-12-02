'use client';
import { useState } from 'react';
import { Dialog, type Change } from './Story';
import {
  topics,
  type Profile,
  type Topic,
  type Choice,
} from '@/lib/discover/model';
export default function Preferences({
  p,
  change,
  busy,
  close,
}: {
  p: Profile;
  change: Change;
  busy: boolean;
  close: () => void;
}) {
  const [term, setTerm] = useState('');
  const [pendingActivity, setPendingActivity] = useState<boolean | null>(null);
  const remove = (kind: Choice, value: string) =>
    change({ kind, value, on: false });
  return (
    <Dialog title="Reading preferences" onClose={close}>
      <h4>Topics you follow</h4>
      <div className="dq-chips">
        {(Object.entries(topics) as [Topic, string][]).map(([key, label]) => (
          <button
            className="dq-chip"
            key={key}
            aria-pressed={p.topics.includes(key)}
            disabled={busy}
            onClick={() =>
              change({ kind: 'topic', value: key, on: !p.topics.includes(key) })
            }
          >
            {p.topics.includes(key) ? '✓ ' : ''}
            {label}
          </button>
        ))}
      </div>
      <h4>Work and interests</h4>
      <p className="dq-note">
        Add a beat, industry, or subject. Qknows looks for these words in your
        edition’s headlines and summaries.
      </p>
      <form
        className="dq-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            term.trim() &&
            (await change({ kind: 'term', value: term.trim(), on: true }))
          )
            setTerm('');
        }}
      >
        <input
          aria-label="Interest or field of work"
          maxLength={100}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="e.g. renewable energy"
        />
        <button className="dq-button" disabled={busy || !term.trim()}>
          Add interest
        </button>
      </form>
      <div className="dq-chips">
        {p.terms.map((t) => (
          <button
            key={t}
            className="dq-chip"
            aria-label={'Remove interest ' + t}
            disabled={busy}
            onClick={() => remove('term', t)}
          >
            {t} ×
          </button>
        ))}
      </div>
      <label className="dq-switch">
        <span>
          <strong>Use recent Qknows searches</strong>
          <small>
            Suggest topics from the last 30 days of saved thread titles. Only
            topic names are used for ranking.
          </small>
        </span>
        <input
          type="checkbox"
          checked={pendingActivity ?? p.activity}
          disabled={busy}
          onChange={async (e) => {
            const activity = e.target.checked;
            setPendingActivity(activity);
            try {
              await change({ kind: 'preferences', activity });
            } finally {
              setPendingActivity(null);
            }
          }}
        />
      </label>
      {p.activity && (
        <p className="dq-note">
          {p.inferred.length
            ? 'Topics from your searches · ' +
              p.inferred.map((t) => topics[t]).join(', ')
            : 'No topic matches in your recent saved searches yet.'}
        </p>
      )}
      <h4>Publishers you follow</h4>
      {p.outlets.length ? (
        <div className="dq-chips">
          {p.outlets.map((n) => (
            <button
              className="dq-chip"
              key={n}
              disabled={busy}
              onClick={() => remove('outlet', n)}
              aria-label={'Unfollow ' + n}
            >
              {n} ×
            </button>
          ))}
        </div>
      ) : (
        <p className="dq-note">
          Open a story’s coverage to follow its publishers.
        </p>
      )}
      {!!p.muted.length && (
        <>
          <h4>Muted publishers</h4>
          <div className="dq-chips">
            {p.muted.map((n) => (
              <button
                className="dq-chip"
                key={n}
                disabled={busy}
                onClick={() => remove('mute', n)}
              >
                Unmute {n}
              </button>
            ))}
          </div>
        </>
      )}
      {!!p.hidden.length && (
        <button
          className="dq-button"
          disabled={busy}
          onClick={async () => {
            for (const id of p.hidden) if (!(await remove('hide', id))) break;
          }}
        >
          Restore hidden stories ({p.hidden.length})
        </button>
      )}
    </Dialog>
  );
}
