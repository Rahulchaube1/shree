'use client';

/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useState } from 'react';
import {
  Clapperboard,
  Image as ImageIcon,
  Film,
  Code2,
  Sparkles,
  Download,
  Trash2,
  Loader2,
  Copy,
  Check,
  Maximize2,
  Play,
  Layers,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface StudioAsset {
  id: string;
  type: 'image' | 'video' | 'lab';
  prompt: string;
  style: string;
  aspectRatio: string;
  assetUrl: string;
  thumbnailUrl: string;
  code: string;
  metadata?: {
    engine?: string;
    seed?: number;
    width?: number;
    height?: number;
    duration?: number;
    fps?: number;
    storyboard?: string[];
  };
  createdAt: string;
}

const STYLES = [
  { key: 'photorealistic', label: 'Photorealistic' },
  { key: 'cinematic', label: 'Cinematic' },
  { key: 'editorial', label: 'Editorial' },
  { key: '3d', label: '3D Isometric' },
  { key: 'anime', label: 'Anime' },
  { key: 'architectural', label: 'Architectural' },
];

const ASPECT_RATIOS = [
  { key: '16:9', label: '16:9 Wide' },
  { key: '1:1', label: '1:1 Square' },
  { key: '9:16', label: '9:16 Vertical' },
  { key: '4:3', label: '4:3 Classic' },
];

const DURATIONS = [
  { value: 6, label: '6s (3 Scenes)' },
  { value: 9, label: '9s (3 Scenes)' },
  { value: 12, label: '12s (3 Scenes)' },
];

const IMAGE_PROMPTS = [
  'Futuristic snow-capped Himalayan observatory at twilight with warm glowing glass architecture',
  'Minimalist editorial workspace with soft morning sunlight, ceramic coffee cup, architectural shadows',
  'Bioluminescent coral reef underwater macro photography, crystal clear cyan light beams',
];

const VIDEO_PROMPTS = [
  'Aerial flythrough over snow-covered alpine mountains at golden sunrise, mist drifting through peaks',
  'Sleek futuristic electric hypercar driving along a coastal cliff highway at dusk',
  'Macro time-lapse of glowing cyan neural light pathways forming an orbital crystal sphere',
];

const LAB_TEMPLATES = [
  {
    label: 'Competitive Market Matrix',
    prompt: 'AI Search Engines Competitive Landscape 2026',
    style: 'Competitive Matrix',
  },
  {
    label: 'AI Benchmark Explorer',
    prompt: 'Frontier LLM Reasoning and Citation Benchmarks',
    style: 'Benchmark Dashboard',
  },
  {
    label: 'Tech Stack Radar',
    prompt: 'Modern Full-Stack AI Web Infrastructure Stack',
    style: 'Interactive Report',
  },
];

const StudioPage = () => {
  const [mode, setMode] = useState<'image' | 'video' | 'lab'>('image');
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('cinematic');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [duration, setDuration] = useState(6);
  const [generating, setGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const [assets, setAssets] = useState<StudioAsset[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(true);
  const [activeAsset, setActiveAsset] = useState<StudioAsset | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [galleryFilter, setGalleryFilter] = useState<
    'all' | 'image' | 'video' | 'lab'
  >('all');

  useEffect(() => {
    document.title = 'Studio — Qknow';
    fetchAssets();
  }, []);

  const fetchAssets = async () => {
    try {
      setLoadingGallery(true);
      const res = await fetch('/api/studio');
      if (!res.ok) return;
      const data = await res.json();
      const list: StudioAsset[] = data.assets || [];
      setAssets(list);
      if (list.length > 0 && !activeAsset) {
        setActiveAsset(list[0]);
      }
    } catch {
      toast.error('Failed to load Studio creations');
    } finally {
      setLoadingGallery(false);
    }
  };

  const handleGenerate = async (overridePrompt?: string, overrideStyle?: string) => {
    const finalPrompt = (overridePrompt ?? prompt).trim();
    if (!finalPrompt || generating) return;

    setGenerating(true);
    setStatusMsg(
      mode === 'image'
        ? 'Diffusing high-resolution image via Qknow Vision Engine...'
        : mode === 'video'
          ? 'Generating 3 AI storyboard scenes & rendering H.264 MP4 motion video...'
          : 'Researching live sources & compiling interactive Qknow Labs app...',
    );

    try {
      const res = await fetch('/api/studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          prompt: finalPrompt,
          style: overrideStyle ?? style,
          aspectRatio,
          duration,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Generation failed');
      }
      const data = await res.json();
      const created: StudioAsset = data.asset;
      setAssets((prev) => [created, ...prev]);
      setActiveAsset(created);
      setPrompt('');
      toast.success(
        mode === 'image'
          ? 'AI image generated!'
          : mode === 'video'
            ? 'MP4 video rendered and ready to play!'
            : 'Interactive Qknow Lab built!',
      );
    } catch (err: any) {
      toast.error(err?.message || 'Generation failed');
    } finally {
      setGenerating(false);
      setStatusMsg('');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/studio?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      setAssets((prev) => {
        const next = prev.filter((a) => a.id !== id);
        if (activeAsset?.id === id) {
          setActiveAsset(next[0] || null);
        }
        return next;
      });
      toast.success('Removed from Studio gallery');
    } catch {
      toast.error('Could not delete asset');
    }
  };

  const handleCopyHtml = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    toast.success('HTML code copied');
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleDownloadHtml = (asset: StudioAsset) => {
    const blob = new Blob([asset.code], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qknow-lab-${asset.id}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredAssets = assets.filter(
    (a) => galleryFilter === 'all' || a.type === galleryFilter,
  );

  return (
    <div className="min-h-screen pb-24 lg:pb-14">
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 pt-6 pb-4 bg-light-primary/95 dark:bg-dark-primary/95 backdrop-blur-md border-b border-light-200 dark:border-dark-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pplx-teal/12 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan flex items-center justify-center">
              <Clapperboard size={20} />
            </div>
            <div>
              <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-pplx-ink dark:text-pplx-offwhite leading-tight">
                Qknow Studio
              </h1>
              <p className="text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark">
                Generate AI imagery, motion MP4 videos, and interactive research
                apps in one workspace
              </p>
            </div>
          </div>

          {/* 3-Mode Studio Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-light-secondary dark:bg-[#202222] border border-light-200 dark:border-dark-200 self-start sm:self-auto">
            {[
              { key: 'image' as const, label: 'Image Gen', icon: ImageIcon },
              { key: 'video' as const, label: 'Video Gen', icon: Film },
              { key: 'lab' as const, label: 'Qknow Labs', icon: Code2 },
            ].map((tab) => {
              const active = mode === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setMode(tab.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-all',
                    active
                      ? 'bg-white dark:bg-[#2B2E2E] text-pplx-teal dark:text-pplx-cyan shadow-sm'
                      : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                  )}
                >
                  <tab.icon size={14.5} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Creator Controls + Live Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Left: Creation Controls */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#202222] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                {mode === 'image'
                  ? 'AI Image Prompt'
                  : mode === 'video'
                    ? 'AI Motion Video Prompt'
                    : 'Interactive App / Report Topic'}
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan">
                {mode === 'image'
                  ? 'Diffusion Engine'
                  : mode === 'video'
                    ? '3-Scene + FFmpeg H.264'
                    : 'Live Web + HTML'}
              </span>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder={
                mode === 'image'
                  ? 'Describe the scene, lighting, lens, and mood...'
                  : mode === 'video'
                    ? 'Describe the cinematic motion sequence you want rendered as MP4...'
                    : 'Describe an interactive dashboard, competitive matrix, or data explorer to generate...'
              }
              className="w-full rounded-xl bg-light-secondary/60 dark:bg-[#191A1A] border border-light-200 dark:border-[#303333] p-3 text-[14px] text-pplx-ink dark:text-pplx-offwhite placeholder:text-pplx-muted-light/70 focus:outline-none focus:border-pplx-teal dark:focus:border-pplx-cyan resize-none"
            />

            {/* Style Pills (Image & Video) */}
            {mode !== 'lab' && (
              <div className="space-y-2">
                <label className="text-[11.5px] font-medium uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark">
                  Visual Style
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {STYLES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setStyle(s.key)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-[12px] font-medium border transition-colors',
                        style === s.key
                          ? 'bg-pplx-teal/12 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan border-pplx-teal/40 dark:border-pplx-cyan/40'
                          : 'bg-light-secondary/50 dark:bg-[#191A1A] text-pplx-muted-light dark:text-pplx-muted-dark border-light-200 dark:border-[#2E3131] hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                      )}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Aspect Ratio & Video Duration */}
            {mode !== 'lab' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11.5px] font-medium uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark">
                    Aspect Ratio
                  </label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    className="w-full rounded-lg bg-light-secondary/60 dark:bg-[#191A1A] border border-light-200 dark:border-[#303333] px-3 py-2 text-[13px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
                  >
                    {ASPECT_RATIOS.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                {mode === 'video' && (
                  <div className="space-y-1.5">
                    <label className="text-[11.5px] font-medium uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark">
                      Duration
                    </label>
                    <select
                      value={duration}
                      onChange={(e) => setDuration(Number(e.target.value))}
                      className="w-full rounded-lg bg-light-secondary/60 dark:bg-[#191A1A] border border-light-200 dark:border-[#303333] px-3 py-2 text-[13px] text-pplx-ink dark:text-pplx-offwhite focus:outline-none focus:border-pplx-teal"
                    >
                      {DURATIONS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Generate Action Button */}
            <button
              type="button"
              disabled={generating || !prompt.trim()}
              onClick={() => handleGenerate()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#13343B] hover:bg-pplx-teal-hover dark:hover:bg-pplx-cyan-hover font-medium text-[14px] transition-all disabled:opacity-50"
            >
              {generating ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>
                    {mode === 'video'
                      ? 'Rendering MP4 Video...'
                      : mode === 'lab'
                        ? 'Building Interactive Lab...'
                        : 'Generating Image...'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>
                    {mode === 'image'
                      ? 'Generate Image'
                      : mode === 'video'
                        ? 'Generate MP4 Video'
                        : 'Build Interactive Lab'}
                  </span>
                </>
              )}
            </button>

            {statusMsg && (
              <p className="text-[12px] text-pplx-teal dark:text-pplx-cyan text-center animate-pulse">
                {statusMsg}
              </p>
            )}

            {/* Quick Starter Presets */}
            <div className="pt-3 border-t border-light-200/70 dark:border-dark-200/70 space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-pplx-muted-light dark:text-pplx-muted-dark">
                {mode === 'lab' ? 'Quick Lab Templates' : 'Try a Starter Prompt'}
              </p>
              <div className="space-y-1.5">
                {mode === 'lab'
                  ? LAB_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        disabled={generating}
                        onClick={() => {
                          setPrompt(tpl.prompt);
                          handleGenerate(tpl.prompt, tpl.style);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-[12.5px] bg-light-secondary/60 dark:bg-[#191A1A] hover:bg-light-200/70 dark:hover:bg-[#272929] border border-light-200/70 dark:border-dark-200 text-pplx-ink dark:text-pplx-offwhite transition-colors flex items-center justify-between"
                      >
                        <span className="font-medium">{tpl.label}</span>
                        <span className="text-[11px] text-pplx-teal dark:text-pplx-cyan">
                          Build →
                        </span>
                      </button>
                    ))
                  : (mode === 'image' ? IMAGE_PROMPTS : VIDEO_PROMPTS).map(
                      (sample, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPrompt(sample)}
                          className="w-full text-left px-3 py-2 rounded-lg text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite bg-light-secondary/50 dark:bg-[#191A1A] hover:bg-light-200/60 dark:hover:bg-[#262828] border border-light-200/60 dark:border-dark-200 transition-colors line-clamp-2"
                        >
                          {sample}
                        </button>
                      ),
                    )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Active Stage Preview */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#202222] overflow-hidden min-h-[420px] flex flex-col">
            {activeAsset ? (
              <>
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-light-200 dark:border-dark-200">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold uppercase tracking-wider bg-pplx-teal/12 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan">
                        {activeAsset.type}
                      </span>
                      <span className="text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark truncate">
                        {activeAsset.metadata?.engine || activeAsset.style}
                      </span>
                    </div>
                    <p className="text-[13.5px] font-medium text-pplx-ink dark:text-pplx-offwhite truncate mt-0.5">
                      {activeAsset.prompt}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {activeAsset.type === 'lab' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCopyHtml(activeAsset.code)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-light-200 dark:border-dark-200 text-[12px] font-medium text-pplx-ink dark:text-pplx-offwhite hover:border-pplx-teal"
                        >
                          {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                          <span>{copiedCode ? 'Copied' : 'HTML'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadHtml(activeAsset)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#13343B] text-[12px] font-medium"
                        >
                          <Download size={13} />
                          <span>Export</span>
                        </button>
                      </>
                    ) : (
                      <a
                        href={activeAsset.assetUrl}
                        download={`${activeAsset.id}.${activeAsset.type === 'video' ? 'mp4' : 'jpg'}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-pplx-teal dark:bg-pplx-cyan text-white dark:text-[#13343B] text-[12px] font-medium"
                      >
                        <Download size={13} />
                        <span>
                          Download {activeAsset.type === 'video' ? 'MP4' : 'JPG'}
                        </span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(activeAsset.id)}
                      title="Delete creation"
                      className="p-1.5 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Stage Content */}
                <div className="flex-1 bg-[#121313] flex flex-col items-center justify-center p-4">
                  {activeAsset.type === 'image' && (
                    <img
                      src={activeAsset.assetUrl}
                      alt={activeAsset.prompt}
                      className="max-h-[460px] w-auto rounded-xl object-contain shadow-lg"
                    />
                  )}

                  {activeAsset.type === 'video' && (
                    <div className="w-full space-y-3">
                      <video
                        key={activeAsset.id}
                        src={activeAsset.assetUrl}
                        poster={activeAsset.thumbnailUrl}
                        controls
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full max-h-[400px] rounded-xl bg-black shadow-lg"
                      />
                      {activeAsset.metadata?.storyboard &&
                        activeAsset.metadata.storyboard.length > 0 && (
                          <div className="pt-1">
                            <p className="text-[11px] font-medium uppercase tracking-wider text-[#9A9E9E] mb-2 flex items-center gap-1.5">
                              <Layers size={12} /> Storyboard Keyframes (Ken
                              Burns + XFade)
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                              {activeAsset.metadata.storyboard.map(
                                (frameUrl, idx) => (
                                  <div
                                    key={idx}
                                    className="relative rounded-lg overflow-hidden border border-[#2C2F2F] aspect-video bg-black"
                                  >
                                    <img
                                      src={frameUrl}
                                      alt={`Scene ${idx + 1}`}
                                      className="w-full h-full object-cover"
                                    />
                                    <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-white font-medium">
                                      Scene {idx + 1}
                                    </span>
                                  </div>
                                ),
                              )}
                            </div>
                          </div>
                        )}
                    </div>
                  )}

                  {activeAsset.type === 'lab' && (
                    <iframe
                      key={activeAsset.id}
                      title={activeAsset.prompt}
                      srcDoc={activeAsset.code}
                      sandbox="allow-scripts allow-same-origin"
                      className="w-full h-[460px] rounded-xl border border-[#2E3131] bg-[#191A1A]"
                    />
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
                <div className="w-14 h-14 rounded-2xl bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan flex items-center justify-center mb-4">
                  {mode === 'image' ? (
                    <ImageIcon size={26} />
                  ) : mode === 'video' ? (
                    <Film size={26} />
                  ) : (
                    <Code2 size={26} />
                  )}
                </div>
                <h3 className="text-[17px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                  Your Qknow Studio Canvas
                </h3>
                <p className="text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark max-w-sm mt-1.5 leading-relaxed">
                  Enter a prompt on the left to diffuse images, render real H.264
                  MP4 videos with Ken Burns cinematography, or build live
                  interactive Qknow Labs apps.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Persistent Creations Gallery */}
      <div className="mt-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-[18px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
            Creations Gallery ({filteredAssets.length})
          </h2>
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-light-secondary dark:bg-[#202222] border border-light-200 dark:border-dark-200 self-start">
            {(['all', 'image', 'video', 'lab'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setGalleryFilter(f)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-[12px] font-medium capitalize transition-colors',
                  galleryFilter === f
                    ? 'bg-white dark:bg-[#2B2E2E] text-pplx-teal dark:text-pplx-cyan shadow-sm'
                    : 'text-pplx-muted-light dark:text-pplx-muted-dark',
                )}
              >
                {f === 'lab' ? 'Labs' : f}
              </button>
            ))}
          </div>
        </div>

        {loadingGallery ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-52 rounded-2xl bg-light-secondary dark:bg-[#202222] animate-pulse"
              />
            ))}
          </div>
        ) : filteredAssets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-light-200 dark:border-dark-200 p-8 text-center text-[13.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
            No creations saved yet. Generate your first image, MP4 video, or
            interactive Lab above!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAssets.map((asset) => {
              const selected = activeAsset?.id === asset.id;
              return (
                <div
                  key={asset.id}
                  onClick={() => setActiveAsset(asset)}
                  className={cn(
                    'group cursor-pointer rounded-2xl overflow-hidden border bg-white dark:bg-[#202222] transition-all flex flex-col',
                    selected
                      ? 'border-pplx-teal dark:border-pplx-cyan ring-2 ring-pplx-teal/15 dark:ring-pplx-cyan/15'
                      : 'border-light-200 dark:border-dark-200 hover:border-pplx-teal/50',
                  )}
                >
                  <div className="relative aspect-video bg-[#161717] overflow-hidden flex items-center justify-center">
                    {asset.type === 'lab' ? (
                      <div className="flex flex-col items-center justify-center p-4 text-center">
                        <Code2
                          size={28}
                          className="text-pplx-teal dark:text-pplx-cyan mb-2"
                        />
                        <span className="text-[12px] font-medium text-pplx-offwhite">
                          Interactive Qknow Lab
                        </span>
                      </div>
                    ) : (
                      <img
                        src={asset.thumbnailUrl || asset.assetUrl}
                        alt={asset.prompt}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-sm text-[10.5px] font-semibold uppercase text-white flex items-center gap-1">
                      {asset.type === 'video' && <Play size={10} />}
                      {asset.type}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveAsset(asset);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Inspect in stage"
                    >
                      <Maximize2 size={12} />
                    </button>
                  </div>
                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite line-clamp-1">
                        {asset.prompt}
                      </p>
                      <p className="text-[11px] text-pplx-muted-light dark:text-pplx-muted-dark mt-0.5">
                        {asset.style} · {asset.aspectRatio}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(asset.id);
                      }}
                      className="p-1.5 rounded-lg text-pplx-muted-light dark:text-pplx-muted-dark hover:text-rose-500 transition-colors shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudioPage;
