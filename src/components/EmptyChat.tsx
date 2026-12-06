'use client';

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Atom,
  CloudSun,
  Calculator,
  ArrowUpRight,
  Clapperboard,
  LineChart,
  Compass,
  Globe,
  GraduationCap,
  Landmark,
  FileBadge2,
  Bookmark,
  Search,
  Sparkles,
  X,
} from '@/components/brand/Icons';
import MessageInput from './MessageInput';
import WeatherWidget from './WeatherWidget';
import NewsArticleWidget from './NewsArticleWidget';
import SettingsButtonMobile from '@/components/Settings/SettingsButtonMobile';
import { QknowWordmark } from './PerplexityLogo';
import { useChat } from '@/lib/hooks/useChat';
import {
  getShowNewsWidget,
  getShowWeatherWidget,
} from '@/lib/config/clientRegistry';
import { accountStorage } from '@/lib/account/browser';
import type { SavedAnswerEntry } from './AnswerActivity';

const FOCUS_MODES = [
  { id: 'web', label: 'Web', sources: ['web'], mode: 'speed', icon: Globe },
  {
    id: 'deep',
    label: 'Deep Research',
    sources: ['web', 'academic'],
    mode: 'quality',
    icon: Sparkles,
  },
  {
    id: 'academic',
    label: 'Academic',
    sources: ['academic'],
    mode: 'balanced',
    icon: GraduationCap,
  },
  {
    id: 'finance',
    label: 'Finance & SEC',
    sources: ['finance', 'web'],
    mode: 'balanced',
    icon: Landmark,
  },
  {
    id: 'news',
    label: 'Live News',
    sources: ['news'],
    mode: 'speed',
    icon: Search,
  },
  {
    id: 'patents',
    label: 'Patents',
    sources: ['patents'],
    mode: 'balanced',
    icon: FileBadge2,
  },
];

const STARTER_PROMPTS = [
  {
    label: 'Quantum computing breakthroughs',
    query: 'What are the latest quantum computing breakthroughs? Include peer-reviewed citations and key metrics.',
    icon: Atom,
  },
  {
    label: 'Nvidia stock & SEC filings',
    query: 'NVDA stock price, market cap, and latest SEC revenue growth trends',
    icon: TrendingUp,
  },
  {
    label: 'Compare Claude vs GPT vs Gemini',
    query: 'Compare the latest frontier AI models in a structured table covering benchmarks, pricing, context length and strengths.',
    icon: Sparkles,
  },
  {
    label: 'Weather in Tokyo',
    query: 'Weather in Tokyo',
    icon: CloudSun,
  },
  {
    label: 'Calculate 245 * 18 + sqrt(144)',
    query: 'Calculate 245 * 18 + sqrt(144)',
    icon: Calculator,
  },
];

const EmptyChat = () => {
  const {
    sendMessage,
    sources,
    setSources,
    optimizationMode,
    setOptimizationMode,
  } = useChat();
  const [showWeather, setShowWeather] = useState(() =>
    typeof window !== 'undefined' ? getShowWeatherWidget() : true,
  );
  const [showNews, setShowNews] = useState(() =>
    typeof window !== 'undefined' ? getShowNewsWidget() : true,
  );
  const [savedAnswers, setSavedAnswers] = useState<SavedAnswerEntry[]>([]);

  useEffect(() => {
    const updateWidgetVisibility = () => {
      setShowWeather(getShowWeatherWidget());
      setShowNews(getShowNewsWidget());
    };

    const loadSaved = () => {
      try {
        const raw = accountStorage.getItem('qknow_saved_answers');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setSavedAnswers(parsed.slice(0, 6));
        }
      } catch {
        // ignore storage errors
      }
    };

    updateWidgetVisibility();
    loadSaved();

    window.addEventListener('client-config-changed', updateWidgetVisibility);
    window.addEventListener('storage', updateWidgetVisibility);

    return () => {
      window.removeEventListener(
        'client-config-changed',
        updateWidgetVisibility,
      );
      window.removeEventListener('storage', updateWidgetVisibility);
    };
  }, []);

  function isFocusActive(f: (typeof FOCUS_MODES)[number]) {
    if (f.id === 'deep') return optimizationMode === 'quality';
    if (optimizationMode === 'quality') return false;
    return (
      sources.length === f.sources.length &&
      f.sources.every((s) => sources.includes(s))
    );
  }

  function removeSaved(id: string) {
    const next = savedAnswers.filter((x) => x.id !== id);
    setSavedAnswers(next);
    try {
      accountStorage.setItem('qknow_saved_answers', JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Mobile Header */}
      <div className="lg:hidden flex items-center justify-between pt-4 pb-2">
        <a href="/">
          <QknowWordmark size="sm" />
        </a>
        <SettingsButtonMobile />
      </div>

      {/* Centered Qknows Search Canvas */}
      <div className="flex-1 flex flex-col items-center justify-center max-w-[780px] w-full mx-auto pb-28 lg:pb-16 pt-6">
        <div className="flex flex-col items-center w-full">
          <div className="q-welcome-heading">
            <img
              src="/brand/qknows/art/welcome.webp"
              className="q-welcome-art"
              width="76"
              height="64"
              alt=""
            />
            <h1 className="q-welcome-title">What can I help you explore?</h1>
          </div>

          <MessageInput welcome />

          {/* 1-Click Search Focus Bar */}
          <div
            className="q-focus-bar"
            role="group"
            aria-label="Quick search focus"
          >
            {FOCUS_MODES.map((f) => {
              const active = isFocusActive(f);
              const Icon = f.icon;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  className={active ? 'q-focus-active' : ''}
                  onClick={() => {
                    setSources(f.sources);
                    setOptimizationMode(f.mode);
                  }}
                >
                  <Icon size={13} />
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick-Starter Suggestion Chips + Direct Sectors/Studio/Finance Access */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-3 w-full">
            {STARTER_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => sendMessage(item.query)}
                className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark bg-light-secondary/70 dark:bg-[#303030]/90 border border-light-200 dark:border-dark-200 hover:border-pplx-teal/50 dark:hover:border-pplx-cyan/50 hover:text-pplx-ink dark:hover:text-pplx-offwhite transition-all duration-150"
              >
                <item.icon
                  size={13}
                  className="text-pplx-teal dark:text-pplx-cyan shrink-0"
                />
                <span>{item.label}</span>
                <ArrowUpRight
                  size={12}
                  className="opacity-0 -ml-1 group-hover:opacity-70 group-hover:ml-0 transition-all duration-150"
                />
              </button>
            ))}

            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('qknow:open-lens', { detail: 'translate' }),
                )
              }
              className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] font-medium text-pplx-teal dark:text-pplx-cyan bg-pplx-teal/10 dark:bg-pplx-cyan/15 border border-pplx-teal/35 dark:border-pplx-cyan/35 hover:border-pplx-teal/70 dark:hover:border-pplx-cyan/70 transition-all duration-150"
            >
              <Sparkles size={13} className="shrink-0" />
              <span>Qknows Lens (Live Translate &amp; Camera)</span>
            </button>

            <Link
              href="/sectors"
              className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] font-medium text-pplx-teal dark:text-pplx-cyan bg-pplx-teal/8 dark:bg-pplx-cyan/12 border border-pplx-teal/25 dark:border-pplx-cyan/25 hover:border-pplx-teal/60 dark:hover:border-pplx-cyan/60 transition-all duration-150"
            >
              <Compass size={13} className="shrink-0" />
              <span>24 Verified Sectors</span>
              <ArrowUpRight size={12} className="opacity-75" />
            </Link>

            <Link
              href="/studio"
              className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] font-medium text-pplx-teal dark:text-pplx-cyan bg-pplx-teal/8 dark:bg-pplx-cyan/12 border border-pplx-teal/25 dark:border-pplx-cyan/25 hover:border-pplx-teal/60 dark:hover:border-pplx-cyan/60 transition-all duration-150"
            >
              <Clapperboard size={13} className="shrink-0" />
              <span>AI Image &amp; Video Studio</span>
              <ArrowUpRight size={12} className="opacity-75" />
            </Link>

            <Link
              href="/finance"
              className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark bg-light-secondary/70 dark:bg-[#303030]/90 border border-light-200 dark:border-dark-200 hover:border-pplx-teal/50 dark:hover:border-pplx-cyan/50 hover:text-pplx-ink dark:hover:text-pplx-offwhite transition-all duration-150"
            >
              <LineChart
                size={13}
                className="text-pplx-teal dark:text-pplx-cyan shrink-0"
              />
              <span>Live Finance Terminal</span>
              <ArrowUpRight
                size={12}
                className="opacity-0 -ml-1 group-hover:opacity-70 group-hover:ml-0 transition-all duration-150"
              />
            </Link>
          </div>
        </div>

        {/* Pinned Answers Quick Drawer (when user has saved answers) */}
        {savedAnswers.length > 0 && (
          <details className="q-today q-pinned-drawer">
            <summary>
              <Bookmark size={13} className="inline mr-1.5 -mt-0.5" />
              Pinned answers ({savedAnswers.length})
            </summary>
            <div className="q-pinned-grid">
              {savedAnswers.map((item) => (
                <div key={item.id} className="q-pinned-card">
                  <button
                    type="button"
                    className="q-pinned-open"
                    onClick={() => sendMessage(item.question)}
                  >
                    <strong>{item.question}</strong>
                    <p>{item.excerpt}</p>
                    <small>
                      {item.sourceCount}{' '}
                      {item.sourceCount === 1 ? 'source' : 'sources'} ·{' '}
                      {item.savedAt.slice(0, 10)}
                    </small>
                  </button>
                  <button
                    type="button"
                    className="q-pinned-del"
                    aria-label="Remove pinned answer"
                    onClick={() => removeSaved(item.id)}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          </details>
        )}

        {/* Sleek Home Widgets Strip */}
        {(showWeather || showNews) && (
          <details className="q-today">
            <summary>Today’s briefing</summary>
            <div className="grid grid-cols-1 sm:grid-cols-2 w-full gap-3 mt-3">
              {showWeather && <WeatherWidget />}
              {showNews && <NewsArticleWidget />}
            </div>
          </details>
        )}
      </div>
    </div>
  );
};

export default EmptyChat;
