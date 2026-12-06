'use client';
import { useEffect, useState } from 'react';
import { Download } from '@/components/brand/Icons';
import { accountStorage } from '@/lib/account/browser';

type NoteTag = 'Finding' | 'Metric' | 'Risk' | 'Question';

type SectorNote = {
  id: string;
  tag: NoteTag;
  text: string;
  createdAt: string;
};

export default function SectorNotes({
  slug,
  name,
}: {
  slug: string;
  name: string;
}) {
  const storageKey = 'qknow_sector_notes_' + slug;
  const [notes, setNotes] = useState<SectorNote[]>([]);
  const [text, setText] = useState('');
  const [tag, setTag] = useState<NoteTag>('Finding');

  useEffect(() => {
    try {
      const raw = accountStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setNotes(parsed);
      }
    } catch {
      // ignore corrupted storage
    }
  }, [storageKey]);

  function persist(next: SectorNote[]) {
    setNotes(next);
    try {
      accountStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }

  function addNote(e: React.FormEvent) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    const item: SectorNote = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      tag,
      text: clean.slice(0, 500),
      createdAt: new Date().toISOString(),
    };
    persist([item, ...notes].slice(0, 40));
    setText('');
  }

  function exportMarkdown() {
    const md = [
      `# ${name} — Qknows Research Dossier`,
      `Exported: ${new Date().toISOString().slice(0, 10)}`,
      '',
      ...notes.map(
        (n) =>
          `- **[${n.tag}]** (${n.createdAt.slice(0, 10)}) ${n.text}`,
      ),
      '',
    ].join('\n');
    const url = URL.createObjectURL(
      new Blob([md], { type: 'text/markdown;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-research-dossier.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  return (
    <section className="qs-notes" aria-label={name + ' research scratchpad'}>
      <div className="qs-digest-head">
        <h2>Research scratchpad</h2>
        {notes.length > 0 && (
          <button
            type="button"
            className="qs-action"
            onClick={exportMarkdown}
            title="Export your notes as a Markdown report"
          >
            <Download size={14} />
            Export .md
          </button>
        )}
      </div>
      <p className="qs-muted">
        Pin key numbers, risks or open questions for this sector on this device.
      </p>
      <form className="qs-note-form" onSubmit={addNote}>
        <select
          aria-label="Note category"
          value={tag}
          onChange={(e) => setTag(e.target.value as NoteTag)}
        >
          <option value="Finding">Finding</option>
          <option value="Metric">Metric</option>
          <option value="Risk">Risk</option>
          <option value="Question">Question</option>
        </select>
        <input
          type="text"
          value={text}
          maxLength={500}
          placeholder="Log a finding, figure or follow-up…"
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="qs-action" disabled={!text.trim()}>
          Pin
        </button>
      </form>
      {notes.length > 0 && (
        <ul className="qs-note-list">
          {notes.map((n) => (
            <li key={n.id}>
              <div>
                <span className={`qs-note-tag qs-note-${n.tag.toLowerCase()}`}>
                  {n.tag}
                </span>
                <span>{n.text}</span>
              </div>
              <button
                type="button"
                aria-label="Remove note"
                onClick={() => persist(notes.filter((x) => x.id !== n.id))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
