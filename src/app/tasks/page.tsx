'use client';

import React, { useEffect, useState } from 'react';
import {
  Clock4,
  Plus,
  Play,
  Trash2,
  Loader2,
  ExternalLink,
  CheckCircle2,
  PauseCircle,
  X,
} from 'lucide-react';
import Markdown from 'markdown-to-jsx';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface TaskSource {
  title: string;
  url: string;
}

interface TaskItem {
  id: string;
  title: string;
  prompt: string;
  frequency: string;
  sources: string[];
  enabled: number;
  lastRunAt: string | null;
  lastResult: string | null;
  lastSources: TaskSource[];
  createdAt: string;
}

const TasksPage = () => {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState<string | null>(null);

  // Create form modal
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [sourceFocus, setSourceFocus] = useState<'web' | 'academic'>('web');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    document.title = 'Tasks — Qknow';
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/tasks');
      if (!res.ok) return;
      const data = await res.json();
      setTasks(data.tasks || []);
    } catch {
      toast.error('Failed to load Tasks');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !prompt.trim() || creating) return;
    setCreating(true);
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          prompt: prompt.trim(),
          frequency,
          sources: [sourceFocus],
        }),
      });
      if (!res.ok) throw new Error('Create failed');
      const data = await res.json();
      setTasks((prev) => [data.task, ...prev]);
      setTitle('');
      setPrompt('');
      setShowCreate(false);
      toast.success('Automated Task monitor created');
    } catch {
      toast.error('Could not create Task');
    } finally {
      setCreating(false);
    }
  };

  const handleRunNow = async (task: TaskItem) => {
    if (runningId) return;
    setRunningId(task.id);
    try {
      const res = await fetch('/api/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: task.id, action: 'run' }),
      });
      if (!res.ok) throw new Error('Run failed');
      const data = await res.json();
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? data.task : t)),
      );
      toast.success(`Live briefing updated for "${task.title}"`);
    } catch {
      toast.error('Task run failed');
    } finally {
      setRunningId(null);
    }
  };

  const handleToggleEnabled = async (task: TaskItem) => {
    const nextEnabled = task.enabled ? false : true;
    try {
      const res = await fetch('/api/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: task.id, enabled: nextEnabled }),
      });
      if (!res.ok) throw new Error('Toggle failed');
      const data = await res.json();
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? data.task : t)),
      );
      toast.info(nextEnabled ? 'Task monitor active' : 'Task monitor paused');
    } catch {
      toast.error('Failed to update task status');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/tasks?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      setTasks((prev) => prev.filter((t) => t.id !== id));
      toast.success('Task deleted');
    } catch {
      toast.error('Could not delete Task');
    }
  };

  return (
    <div className="min-h-screen pb-24 lg:pb-14">
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 pt-6 pb-4 bg-light-primary/95 dark:bg-dark-primary/95 backdrop-blur-md border-b border-light-200 dark:border-dark-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pplx-teal/12 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan flex items-center justify-center">
              <Clock4 size={20} />
            </div>
            <div>
              <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-pplx-ink dark:text-pplx-offwhite leading-tight">
                Qknow Tasks
              </h1>
              <p className="text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark">
                Automated recurring research monitors — trigger instant live
                briefings anytime
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover text-[13px] font-medium transition-colors self-start sm:self-auto"
          >
            <Plus size={16} />
            <span>New Task Monitor</span>
          </button>
        </div>
      </div>

      {/* Tasks List */}
      <div className="mt-6 space-y-4">
        {loading ? (
          [1, 2].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-light-secondary dark:bg-[#303030] animate-pulse"
            />
          ))
        ) : tasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-light-200 dark:border-dark-200 p-10 text-center text-[13.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
            No scheduled Tasks yet. Create a monitor to track markets, research
            papers, or competitors automatically.
          </div>
        ) : (
          tasks.map((task) => {
            const isRunning = runningId === task.id;
            const active = Boolean(task.enabled);
            return (
              <div
                key={task.id}
                className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-[17px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                        {task.title}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium uppercase tracking-wider bg-light-secondary dark:bg-[#383838] text-pplx-muted-light dark:text-pplx-muted-dark">
                        {task.frequency}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium',
                          active
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
                        )}
                      >
                        {active ? (
                          <CheckCircle2 size={11} />
                        ) : (
                          <PauseCircle size={11} />
                        )}
                        <span>{active ? 'Active' : 'Paused'}</span>
                      </span>
                    </div>
                    <p className="text-[13.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                      Prompt: <span className="text-pplx-ink dark:text-pplx-offwhite">{task.prompt}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => handleRunNow(task)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] hover:bg-pplx-teal-hover text-[12.5px] font-medium transition-colors disabled:opacity-50"
                    >
                      {isRunning ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Play size={14} />
                      )}
                      <span>{isRunning ? 'Running...' : 'Run Now'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(task)}
                      className="px-3 py-1.5 rounded-xl border border-light-200 dark:border-dark-200 text-[12.5px] font-medium text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite transition-colors"
                    >
                      {active ? 'Pause' : 'Resume'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(task.id)}
                      title="Delete task"
                      className="p-2 rounded-xl text-pplx-muted-light hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Live Briefing Output */}
                {task.lastResult ? (
                  <div className="rounded-xl bg-light-secondary/65 dark:bg-[#212121] border border-light-200/80 dark:border-dark-200/80 p-4 space-y-3">
                    <Markdown className="pplx-prose text-[13.5px] max-w-none">
                      {task.lastResult}
                    </Markdown>
                    {task.lastSources && task.lastSources.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-light-200/60 dark:border-dark-200/60">
                        {task.lastSources.map((src, i) => (
                          <a
                            key={i}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#303030] border border-light-200 dark:border-dark-200 text-[11.5px] text-pplx-teal dark:text-pplx-cyan hover:underline max-w-[240px] truncate"
                          >
                            <span className="font-semibold">[{i + 1}]</span>
                            <span className="truncate">{src.title}</span>
                            <ExternalLink size={10} className="shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl bg-light-secondary/40 dark:bg-[#212121]/60 border border-dashed border-light-200 dark:border-dark-200 px-4 py-3 text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                    Click <strong>Run Now</strong> to pull a fresh live briefing
                    from verified web sources.
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Create Task Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-2xl bg-light-primary dark:bg-[#303030] border border-light-200 dark:border-dark-200 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                Create Research Task
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-pplx-muted-light hover:bg-light-secondary dark:hover:bg-[#383838]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite">
                Monitor Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Daily AI Hardware & GPU Brief"
                className="w-full rounded-xl bg-white dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3 py-2 text-[13.5px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite">
                Research Prompt *
              </label>
              <textarea
                required
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Latest breakthroughs in AI inference chips, Nvidia Blackwell supply, and open weights models"
                className="w-full rounded-xl bg-white dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3 py-2 text-[13.5px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite">
                  Schedule Frequency
                </label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full rounded-xl bg-white dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3 py-2 text-[13px] text-pplx-ink dark:text-pplx-offwhite"
                >
                  <option value="hourly">Hourly</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite">
                  Source Focus
                </label>
                <select
                  value={sourceFocus}
                  onChange={(e) =>
                    setSourceFocus(e.target.value as 'web' | 'academic')
                  }
                  className="w-full rounded-xl bg-white dark:bg-[#212121] border border-light-200 dark:border-[#424242] px-3 py-2 text-[13px] text-pplx-ink dark:text-pplx-offwhite"
                >
                  <option value="web">Live Web &amp; News</option>
                  <option value="academic">Academic &amp; arXiv</option>
                </select>
              </div>
            </div>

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
                disabled={creating || !title.trim() || !prompt.trim()}
                className="px-4 py-2 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#171717] text-[13px] font-medium disabled:opacity-50"
              >
                {creating ? 'Creating...' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default TasksPage;
