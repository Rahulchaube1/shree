'use client';

/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useState } from 'react';
import {
  Plus,
  Edit3,
  Eye,
  Save,
  Trash2,
  FileDown,
  Printer,
  ExternalLink,
  Loader2,
  Sparkles,
  X,
} from '@/components/brand/Icons';
import Markdown from 'markdown-to-jsx';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface PageSource {
  title: string;
  url: string;
  content?: string;
}

interface QknowPageItem {
  id: string;
  title: string;
  subtitle: string;
  coverImage: string;
  content: string;
  sources: PageSource[];
  sourceChatId: string | null;
  createdAt: string;
  updatedAt: string;
}

const PagesDirectory = () => {
  const [pages, setPages] = useState<QknowPageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePage, setActivePage] = useState<QknowPageItem | null>(null);
  const [editing, setEditing] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);

  // Create new auto-researched Page modal
  const [showCreate, setShowCreate] = useState(false);
  const [newTopic, setNewTopic] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    document.title = 'Pages — Qknows';
    fetchPages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchPages = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/pages');
      if (!res.ok) return;
      const data = await res.json();
      const list: QknowPageItem[] = (data.pages || []).map((page: QknowPageItem) => ({
        ...page, subtitle: page.subtitle?.replace(/^Published Qknows? Research Brief · (\d+) verified sources$/, 'Published Qknows Research Brief · $1 cited sources')
      }));
      setPages(list);

      const urlId =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('id')
          : null;
      const target = (urlId && list.find((p) => p.id === urlId)) || list[0];
      if (target) openPage(target);
    } catch {
      toast.error('Failed to load Qknows Pages');
    } finally {
      setLoading(false);
    }
  };

  const openPage = (p: QknowPageItem) => {
    setActivePage(p);
    setEditTitle(p.title);
    setEditSubtitle(p.subtitle || '');
    setEditContent(p.content || '');
    setEditing(false);
  };

  const handleCreateFromTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopic.trim() || creating) return;
    setCreating(true);
    try {
      const res = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTopic.trim() }),
      });
      if (!res.ok) throw new Error('Generation failed');
      const data = await res.json();
      const created: QknowPageItem = data.page;
      setPages((prev) => [created, ...prev]);
      openPage(created);
      setNewTopic('');
      setShowCreate(false);
      toast.success('Researched & published new Qknows Page!');
    } catch {
      toast.error('Failed to generate Page');
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async () => {
    if (!activePage || saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/pages', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activePage.id,
          title: editTitle.trim(),
          subtitle: editSubtitle.trim(),
          content: editContent,
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      const data = await res.json();
      const updated: QknowPageItem = data.page;
      setPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      openPage(updated);
      toast.success('Page saved');
    } catch {
      toast.error('Could not save edits');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/pages?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      setPages((prev) => {
        const next = prev.filter((p) => p.id !== id);
        if (activePage?.id === id) {
          if (next[0]) openPage(next[0]);
          else setActivePage(null);
        }
        return next;
      });
      toast.success('Page deleted');
    } catch {
      toast.error('Could not delete Page');
    }
  };

  const handleExportMarkdown = (p: QknowPageItem) => {
    let md = `# ${p.title}\n\n_${p.subtitle || ''}_\n\n${p.content}\n`;
    if (p.sources?.length) {
      md += `\n---\n\n## References\n\n`;
      p.sources.forEach((s, i) => {
        md += `${i + 1}. [${s.title}](${s.url})\n`;
      });
    }
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen pb-24 lg:pb-14">
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 pt-6 pb-4 bg-light-primary/95 dark:bg-dark-primary/95 backdrop-blur-md border-b border-light-200 dark:border-dark-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img className="q-section-art" src="/brand/qknows/art/pages.webp" width="76" height="64" alt="" />
            <div>
              <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-pplx-ink dark:text-pplx-offwhite leading-tight">
                Qknows Pages
              </h1>
              <p className="text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark">
                Publishable editorial reports researched live or promoted from
                any Qknows thread
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover text-[13px] font-medium transition-colors self-start sm:self-auto"
          >
            <Plus size={16} />
            <span>Create Page from Topic</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Sidebar Directory */}
        <div className="lg:col-span-4 space-y-2.5">
          {loading ? (
            [1, 2].map((i) => (
              <div
                key={i}
                className="h-24 rounded-2xl bg-light-secondary dark:bg-[#303030] animate-pulse"
              />
            ))
          ) : pages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-light-200 dark:border-dark-200 p-6 text-center text-[13px] text-pplx-muted-light">
              No Pages published yet. Create one from a topic or click{' '}
              <strong>Publish Page</strong> inside any thread.
            </div>
          ) : (
            pages.map((p) => {
              const selected = activePage?.id === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => openPage(p)}
                  className={cn(
                    'cursor-pointer rounded-2xl border p-4 transition-all',
                    selected
                      ? 'bg-white dark:bg-[#303030] border-pplx-teal dark:border-pplx-cyan ring-2 ring-pplx-teal/15'
                      : 'bg-white/70 dark:bg-[#303030]/70 border-light-200 dark:border-dark-200 hover:border-pplx-teal/50',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-[14.5px] font-semibold text-pplx-ink dark:text-pplx-offwhite line-clamp-2">
                        {p.title}
                      </h3>
                      <p className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark line-clamp-1 mt-1">
                        {p.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(p.id);
                      }}
                      className="p-1.5 rounded-lg text-pplx-muted-light hover:text-rose-500 shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark mt-2.5">
                    {p.sources?.length || 0} citations · Updated{' '}
                    {new Date(p.updatedAt).toLocaleDateString()}
                  </p>
                </div>
              );
            })
          )}
        </div>

        {/* Main Editorial Article Canvas */}
        <div className="lg:col-span-8">
          {activePage ? (
            <article className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] overflow-hidden">
              {/* Top Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-light-200 dark:border-dark-200 bg-light-secondary/40 dark:bg-[#100e0c]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing((e) => !e)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium border transition-colors',
                      editing
                        ? 'bg-pplx-teal/12 text-pplx-teal dark:text-pplx-cyan border-pplx-teal/35'
                        : 'bg-white dark:bg-[#383838] text-pplx-ink dark:text-pplx-offwhite border-light-200 dark:border-dark-200',
                    )}
                  >
                    {editing ? <Eye size={13.5} /> : <Edit3 size={13.5} />}
                    <span>{editing ? 'Preview Mode' : 'Edit Markdown'}</span>
                  </button>
                  {editing && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSave}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] text-[12.5px] font-medium"
                    >
                      <Save size={13.5} />
                      <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportMarkdown(activePage)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-200 dark:border-dark-200 bg-white dark:bg-[#383838] text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite hover:border-pplx-teal"
                  >
                    <FileDown size={13.5} />
                    <span>Export .md</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-200 dark:border-dark-200 bg-white dark:bg-[#383838] text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite hover:border-pplx-teal"
                  >
                    <Printer size={13.5} />
                    <span>Print / PDF</span>
                  </button>
                </div>
              </div>

              {/* Cover Hero Image */}
              {activePage.coverImage && !editing && (
                <div className="relative h-56 sm:h-64 w-full bg-[#151717] overflow-hidden">
                  <img
                    src={activePage.coverImage}
                    alt={activePage.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                </div>
              )}

              {/* Article Content or Markdown Editor */}
              <div className="p-6 sm:p-8">
                {editing ? (
                  <div className="space-y-4">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full text-[24px] font-semibold bg-light-secondary/50 dark:bg-[#212121] border border-light-200 dark:border-[#424242] rounded-xl px-4 py-2.5 text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
                    />
                    <input
                      type="text"
                      value={editSubtitle}
                      onChange={(e) => setEditSubtitle(e.target.value)}
                      className="w-full text-[14px] bg-light-secondary/50 dark:bg-[#212121] border border-light-200 dark:border-[#424242] rounded-xl px-4 py-2 text-pplx-muted-light dark:text-pplx-muted-dark focus:outline-none focus:border-pplx-teal"
                    />
                    <textarea
                      rows={16}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full font-mono text-[13.5px] leading-relaxed bg-light-secondary/50 dark:bg-[#212121] border border-light-200 dark:border-[#424242] rounded-xl p-4 text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
                    />
                  </div>
                ) : (
                  <>
                    <h2 className="text-[28px] sm:text-[34px] font-serif font-normal tracking-[-0.02em] text-pplx-ink dark:text-pplx-offwhite leading-tight">
                      {activePage.title}
                    </h2>
                    {activePage.subtitle && (
                      <p className="text-[15px] text-pplx-muted-light dark:text-pplx-muted-dark mt-2 pb-5 border-b border-light-200 dark:border-dark-200">
                        {activePage.subtitle}
                      </p>
                    )}

                    <div className="mt-6">
                      <Markdown className="pplx-prose max-w-none">
                        {activePage.content}
                      </Markdown>
                    </div>

                    {activePage.sources && activePage.sources.length > 0 && (
                      <div className="mt-8 pt-6 border-t border-light-200 dark:border-dark-200 space-y-2.5">
                        <h3 className="text-[13px] font-semibold uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark">
                          Cited sources ({activePage.sources.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {activePage.sources.map((src, i) => (
                            <a
                              key={i}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-light-secondary/50 dark:bg-[#212121] border border-light-200/80 dark:border-dark-200 hover:border-pplx-teal/50 transition-colors"
                            >
                              <span className="text-[12.5px] font-medium text-pplx-ink dark:text-pplx-offwhite truncate">
                                {i + 1}. {src.title}
                              </span>
                              <ExternalLink
                                size={12}
                                className="text-pplx-teal dark:text-pplx-cyan shrink-0"
                              />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </article>
          ) : (
            <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-10 text-center text-pplx-muted-light">
              Select a Page or generate a new researched report from any topic.
            </div>
          )}
        </div>
      </div>

      {/* Create New Page Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateFromTopic}
            className="w-full max-w-md rounded-2xl bg-light-primary dark:bg-[#303030] border border-light-200 dark:border-dark-200 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                Auto-Research New Page
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-pplx-muted-light hover:bg-light-secondary dark:hover:bg-[#383838]"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark">
              Qknows will search live sources, pull an editorial cover image, and
              compile a structured Markdown report automatically.
            </p>
            <input
              type="text"
              required
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder="e.g., Solid-State Batteries Commercialization 2026"
              className="w-full rounded-xl bg-white dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3.5 py-2.5 text-[14px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-xl border border-light-200 dark:border-dark-200 text-[13px] text-pplx-muted-light"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !newTopic.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] text-[13px] font-medium disabled:opacity-50"
              >
                {creating ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>{creating ? 'Researching...' : 'Generate Page'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default PagesDirectory;
