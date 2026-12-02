'use client';

import { Search, Sparkles, Telescope, Scale } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useChat } from '@/lib/hooks/useChat';

const MODES = [
  {
    key: 'speed',
    label: 'Search',
    tooltip: 'Fast, cited answers for everyday queries',
    icon: Search,
  },
  {
    key: 'balanced',
    label: 'Pro',
    tooltip: 'Multi-step search with deeper source verification',
    icon: Sparkles,
  },
  {
    key: 'quality',
    label: 'Research',
    tooltip: 'Deep Research with multi-pass reading & synthesis',
    icon: Telescope,
  },
  {
    key: 'council',
    label: 'Council',
    tooltip: 'Model Council: multi-perspective consensus & contrarian check',
    icon: Scale,
  },
];

const Optimization = () => {
  const { optimizationMode, setOptimizationMode } = useChat();

  return (
    <div
      className="inline-flex items-center p-0.5 rounded-xl bg-light-secondary dark:bg-[#212121] border border-light-200/80 dark:border-[#383838]"
      role="tablist"
      aria-label="Search mode"
    >
      {MODES.map((mode) => {
        const active = optimizationMode === mode.key;
        const Icon = mode.icon;
        return (
          <button
            key={mode.key}
            type="button"
            role="tab"
            aria-selected={active}
            title={mode.tooltip}
            onClick={() => setOptimizationMode(mode.key)}
            className={cn(
              'inline-flex items-center gap-1 px-2 py-1.5 rounded-[10px] text-[12px] font-medium transition-all duration-150',
              active
                ? 'bg-white dark:bg-[#383838] text-pplx-teal dark:text-pplx-cyan shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-pplx-teal/25 dark:border-pplx-cyan/25'
                : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite border border-transparent',
            )}
          >
            <Icon size={13.5} strokeWidth={active ? 2.2 : 1.8} />
            <span className="hidden sm:inline">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default Optimization;
