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
    query:
      'What are the latest quantum computing breakthroughs? Include peer-reviewed citations and key metrics.',
    icon: Atom,
  },
  {
    label: 'Nvidia stock & SEC filings',
    query: 'NVDA stock price, market cap, and latest SEC revenue growth trends',
    icon: TrendingUp,
  },
  {
    label: 'Compare Claude vs GPT vs Gemini',
    query:
      'Compare the latest frontier AI models in a structured table covering benchmarks, pricing, context length and strengths.',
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
    <div className="q-search-home">
      {/* Mobile Header */}
      <div className="lg:hidden flex items-center justify-between pt-4 pb-2">
        <a href="/">
          <QknowWordmark size="sm" />
        </a>
        <SettingsButtonMobile />
      </div>

      {/* Centered Qknows Search Canvas */}
      <div className="q-search-home-inner">
        <div className="q-search-home-main">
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

          <div className="q-search-shelves">
            <section aria-labelledby="q-starters-heading">
              <h2 id="q-starters-heading">Try a search</h2>
              <div className="q-search-list">
                {STARTER_PROMPTS.map(({ label, query, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => sendMessage(query)}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                    <ArrowUpRight size={13} />
                  </button>
                ))}
              </div>
            </section>
            <section aria-labelledby="q-explore-heading">
              <h2 id="q-explore-heading">Explore Qknows</h2>
              <div className="q-search-list">
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent('qknow:open-lens', {
                        detail: 'translate',
                      }),
                    )
                  }
                >
                  <img
                    src="/brand/qknows/art/lens-camera.webp"
                    width="18"
                    height="18"
                    alt=""
                  />
                  <span>Lens · Live Translate &amp; Camera</span>
                  <ArrowUpRight size={13} />
                </button>
                <Link href="/sectors">
                  <Compass size={18} />
                  <span>24 Verified Sectors</span>
                  <ArrowUpRight size={13} />
                </Link>
                <Link href="/studio">
                  <Clapperboard size={18} />
                  <span>AI Image &amp; Video Studio</span>
                  <ArrowUpRight size={13} />
                </Link>
                <Link href="/finance">
                  <LineChart size={18} />
                  <span>Live Finance Terminal</span>
                  <ArrowUpRight size={13} />
                </Link>
              </div>
            </section>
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
