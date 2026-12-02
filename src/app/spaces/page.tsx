'use client';

import { accountStorage } from '@/lib/account/browser';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Layers,
  Plus,
  Search,
  Sparkles,
  Link2,
  Trash2,
  Save,
  X,
  ArrowRight,
  ExternalLink,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface SpaceItem {
  id: string;
  name: string;
  description: string;
  instructions: string;
  icon: string;
  pinnedUrls: string[];
  createdAt: string;
}

const SpacesPage = () => {
  const router = useRouter();
  const [spaces, setSpaces] = useState<SpaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<SpaceItem | null>(null);
  const [spaceQuery, setSpaceQuery] = useState('');

  // Create modal state
  const [showModal, setShowModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newInstr, setNewInstr] = useState('');
  const [newUrls, setNewUrls] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit instructions state
  const [editInstr, setEditInstr] = useState('');
  const [editUrls, setEditUrls] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    document.title = 'Spaces — Qknow';
    fetchSpaces();
  }, []);

  const fetchSpaces = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/spaces');
      if (!res.ok) return;
      const data = await res.json();
      const list: SpaceItem[] = data.spaces || [];
      setSpaces(list);
      if (list.length > 0 && !selected) {
        selectSpace(list[0]);
      }
    } catch {
      toast.error('Could not load Spaces');
    } finally {
      setLoading(false);
    }
  };

  const selectSpace = (sp: SpaceItem) => {
    setSelected(sp);
    setEditInstr(sp.instructions || '');
    setEditUrls((sp.pinnedUrls || []).join('\n'));
  };

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || creating) return;
    setCreating(true);
    try {
      const pinnedUrls = newUrls
        .split('\n')
        .map((u) => u.trim())
        .filter(Boolean);
      const res = await fetch('/api/spaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim(),
          instructions: newInstr.trim(),
          pinnedUrls,
        }),
      });
      if (!res.ok) throw new Error('Failed to create space');
      const data = await res.json();
      const created: SpaceItem = data.space;
      setSpaces((prev) => [created, ...prev]);
      selectSpace(created);
      setNewName('');
      setNewDesc('');
      setNewInstr('');
      setNewUrls('');
      setShowModal(false);
      toast.success(`Space "${created.name}" created`);
    } catch {
      toast.error('Failed to create Space');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      const pinnedUrls = editUrls
        .split('\n')
        .map((u) => u.trim())
        .filter(Boolean);
      const res = await fetch('/api/spaces', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selected.id,
          instructions: editInstr.trim(),
          pinnedUrls,
        }),
      });
      if (!res.ok) throw new Error('Update failed');
      const data = await res.json();
      const updated: SpaceItem = data.space;
      setSpaces((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s)),
      );
      setSelected(updated);
      setSavedNotice(true);
      toast.success('Space instructions saved');
      setTimeout(() => setSavedNotice(false), 1800);
    } catch {
      toast.error('Could not save Space updates');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSpace = async (id: string) => {
    try {
      const res = await fetch(`/api/spaces?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      setSpaces((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (selected?.id === id) {
          if (next[0]) selectSpace(next[0]);
          else setSelected(null);
        }
        return next;
      });
      toast.success('Space deleted');
    } catch {
      toast.error('Failed to delete Space');
    }
  };

  const handleSpaceSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !spaceQuery.trim()) return;
    accountStorage.setItem(
      'qknow_active_space',
      JSON.stringify({
        id: selected.id,
        name: selected.name,
        instructions: editInstr || selected.instructions || '',
      }),
    );
    router.push(
      `/?space=${encodeURIComponent(selected.id)}&q=${encodeURIComponent(spaceQuery.trim())}`,
    );
  };

  return (
    <div className="min-h-screen pb-24 lg:pb-14">
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 pt-6 pb-4 bg-light-primary/95 dark:bg-dark-primary/95 backdrop-blur-md border-b border-light-200 dark:border-dark-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pplx-teal/12 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan flex items-center justify-center">
              <Layers size={20} />
            </div>
            <div>
              <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-pplx-ink dark:text-pplx-offwhite leading-tight">
                Qknow Spaces
              </h1>
              <p className="text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark">
                Dedicated research workspaces with persistent AI instructions
                &amp; pinned reference URLs
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover dark:hover:bg-pplx-cyan-hover text-[13px] font-medium transition-colors self-start sm:self-auto"
          >
            <Plus size={16} />
            <span>New Space</span>
          </button>
        </div>
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Left List of Spaces */}
        <div className="lg:col-span-4 space-y-2.5">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 rounded-2xl bg-light-secondary dark:bg-[#303030] animate-pulse"
              />
            ))
          ) : spaces.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-light-200 dark:border-dark-200 p-6 text-center text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark">
              Create your first Space to organize domain instructions and
              sources.
            </div>
          ) : (
            spaces.map((sp) => {
              const isSelected = selected?.id === sp.id;
              return (
                <div
                  key={sp.id}
                  onClick={() => selectSpace(sp)}
                  className={cn(
                    'cursor-pointer rounded-2xl border p-4 transition-all',
                    isSelected
                      ? 'bg-white dark:bg-[#303030] border-pplx-teal dark:border-pplx-cyan ring-2 ring-pplx-teal/15 dark:ring-pplx-cyan/15'
                      : 'bg-white/70 dark:bg-[#303030]/70 border-light-200 dark:border-dark-200 hover:border-pplx-teal/50',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-pplx-ink dark:text-pplx-offwhite truncate">
                        {sp.name}
                      </h3>
                      <p className="text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark line-clamp-2 mt-1">
                        {sp.description || 'Custom Qknow research workspace'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSpace(sp.id);
                      }}
                      title="Delete Space"
                      className="p-1.5 rounded-lg text-pplx-muted-light hover:text-rose-500 transition-colors shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="flex items-center gap-3 mt-3 text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark">
                    <span className="inline-flex items-center gap-1">
                      <Link2 size={11} /> {sp.pinnedUrls?.length || 0} pinned
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles size={11} /> Custom Prompt
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Active Space Detail Workspace */}
        <div className="lg:col-span-8">
          {selected ? (
            <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-6 space-y-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-pplx-teal/12 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan">
                    Active Workspace
                  </span>
                </div>
                <h2 className="text-[22px] font-semibold text-pplx-ink dark:text-pplx-offwhite mt-2">
                  {selected.name}
                </h2>
                {selected.description && (
                  <p className="text-[13.5px] text-pplx-muted-light dark:text-pplx-muted-dark mt-1">
                    {selected.description}
                  </p>
                )}
              </div>

              {/* Dedicated Space Search Box */}
              <form
                onSubmit={handleSpaceSearch}
                className="rounded-2xl bg-light-secondary/70 dark:bg-[#212121] border border-light-200 dark:border-[#424242] p-3 focus-within:border-pplx-teal dark:focus-within:border-pplx-cyan transition-colors"
              >
                <label className="text-[11px] font-medium uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark px-1">
                  Ask inside &ldquo;{selected.name}&rdquo;
                </label>
                <div className="flex items-center gap-2 mt-1.5">
                  <Search
                    size={16}
                    className="text-pplx-muted-light dark:text-pplx-muted-dark ml-1 shrink-0"
                  />
                  <input
                    type="text"
                    value={spaceQuery}
                    onChange={(e) => setSpaceQuery(e.target.value)}
                    placeholder={`Run a Space-scoped search using "${selected.name}" instructions...`}
                    className="flex-1 bg-transparent text-[14.5px] text-pplx-ink dark:text-pplx-offwhite placeholder:text-pplx-muted-light/70 focus:outline-none py-1"
                  />
                  <button
                    type="submit"
                    disabled={!spaceQuery.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] text-[13px] font-medium disabled:opacity-40"
                  >
                    <span>Ask</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </form>

              {/* Editable Custom Instructions */}
              <div className="space-y-2">
                <label className="text-[12px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                  Custom AI System Instructions
                </label>
                <textarea
                  value={editInstr}
                  onChange={(e) => setEditInstr(e.target.value)}
                  rows={4}
                  placeholder="Specify tone, analytical framework, citation rigor, or output format for every thread in this Space..."
                  className="w-full rounded-xl bg-light-secondary/50 dark:bg-[#212121] border border-light-200 dark:border-[#424242] p-3 text-[13.5px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
                />
              </div>

              {/* Pinned Reference URLs */}
              <div className="space-y-2">
                <label className="text-[12px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                  Pinned Reference URLs (one per line)
                </label>
                <textarea
                  value={editUrls}
                  onChange={(e) => setEditUrls(e.target.value)}
                  rows={3}
                  placeholder="https://arxiv.org/list/cs.AI/recent&#10;https://www.sec.gov/edgar"
                  className="w-full rounded-xl bg-light-secondary/50 dark:bg-[#212121] border border-light-200 dark:border-[#424242] p-3 text-[13px] font-mono text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
                />
                {selected.pinnedUrls && selected.pinnedUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {selected.pinnedUrls.map((url, idx) => (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-light-secondary dark:bg-[#212121] border border-light-200 dark:border-dark-200 text-[12px] text-pplx-teal dark:text-pplx-cyan hover:underline max-w-[260px] truncate"
                      >
                        <ExternalLink size={11} className="shrink-0" />
                        <span className="truncate">{url}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveEdits}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover text-[13px] font-medium transition-colors"
                >
                  {savedNotice ? <Check size={15} /> : <Save size={15} />}
                  <span>
                    {saving
                      ? 'Saving...'
                      : savedNotice
                        ? 'Saved!'
                        : 'Save Space Settings'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-10 text-center text-pplx-muted-light dark:text-pplx-muted-dark">
              Select a Space or click <strong>New Space</strong> to begin.
            </div>
          )}
        </div>
      </div>

      {/* New Space Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateSpace}
            className="w-full max-w-lg rounded-2xl bg-light-primary dark:bg-[#303030] border border-light-200 dark:border-dark-200 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                Create Qknow Space
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-pplx-muted-light hover:bg-light-secondary dark:hover:bg-[#383838]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite">
                Space Name *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., AI Frontier Research, Biotech Due Diligence"
                className="w-full rounded-xl bg-white dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3 py-2 text-[13.5px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite">
                Description
              </label>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="What is this research workspace focused on?"
                className="w-full rounded-xl bg-white dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3 py-2 text-[13.5px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite">
                Custom AI Instructions
              </label>
              <textarea
                rows={3}
                value={newInstr}
                onChange={(e) => setNewInstr(e.target.value)}
                placeholder="Always cite primary sources, highlight quantitative benchmarks, and list key risks..."
                className="w-full rounded-xl bg-white dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3 py-2 text-[13.5px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite">
                Pinned URLs (optional, one per line)
              </label>
              <textarea
                rows={2}
                value={newUrls}
                onChange={(e) => setNewUrls(e.target.value)}
                placeholder="https://arxiv.org"
                className="w-full rounded-xl bg-white dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3 py-2 text-[13px] font-mono text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-light-200 dark:border-dark-200 text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !newName.trim()}
                className="px-4 py-2 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] text-[13px] font-medium disabled:opacity-50"
              >
                {creating ? 'Creating...' : 'Create Space'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default SpacesPage;
