'use client';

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
} from 'lucide-react';
import EmptyChatMessageInput from './EmptyChatMessageInput';
import WeatherWidget from './WeatherWidget';
import NewsArticleWidget from './NewsArticleWidget';
import SettingsButtonMobile from '@/components/Settings/SettingsButtonMobile';
import { QknowMark, QknowWordmark } from './PerplexityLogo';
import { useChat } from '@/lib/hooks/useChat';
import {
  getShowNewsWidget,
  getShowWeatherWidget,
} from '@/lib/config/clientRegistry';

const STARTER_PROMPTS = [
  {
    label: 'Quantum computing breakthroughs',
    query: 'What are the latest quantum computing breakthroughs?',
    icon: Atom,
  },
  {
    label: 'Nvidia stock price',
    query: 'NVDA stock price and market cap',
    icon: TrendingUp,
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
  const { sendMessage } = useChat();
  const [showWeather, setShowWeather] = useState(() =>
    typeof window !== 'undefined' ? getShowWeatherWidget() : true,
  );
  const [showNews, setShowNews] = useState(() =>
    typeof window !== 'undefined' ? getShowNewsWidget() : true,
  );

  useEffect(() => {
    const updateWidgetVisibility = () => {
      setShowWeather(getShowWeatherWidget());
      setShowNews(getShowNewsWidget());
    };

    updateWidgetVisibility();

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

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Mobile Header */}
      <div className="lg:hidden flex items-center justify-between pt-4 pb-2">
        <a href="/">
          <QknowWordmark size="sm" />
        </a>
        <SettingsButtonMobile />
      </div>

      {/* Centered Qknow Search Canvas */}
      <div className="flex-1 flex flex-col items-center justify-center max-w-[740px] w-full mx-auto pb-28 lg:pb-16 pt-6">
        <div className="flex flex-col items-center w-full">
          <div className="flex items-center gap-3 mb-6">
            <QknowMark size={38} />
            <h1 className="q-search-title font-serif text-[40px] sm:text-[57px] font-normal tracking-[-0.028em] text-pplx-ink dark:text-pplx-offwhite text-center leading-tight">
              What would you like to research?
            </h1>
          </div>

          <EmptyChatMessageInput />

          {/* Quick-Starter Suggestion Chips + Direct Studio/Finance Access */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4 w-full">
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

        {/* Sleek Home Widgets Strip */}
        {(showWeather || showNews) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 w-full gap-3 mt-8">
            {showWeather && <WeatherWidget />}
            {showNews && <NewsArticleWidget />}
          </div>
        )}
      </div>
    </div>
  );
};

export default EmptyChat;
