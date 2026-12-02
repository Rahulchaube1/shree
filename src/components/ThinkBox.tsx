'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Sparkles } from '@/components/brand/Icons';
import { cn } from '@/lib/utils';

interface ThinkBoxProps {
  content: string;
  thinkingEnded: boolean;
}

const ThinkBox = ({ content, thinkingEnded }: ThinkBoxProps) => {
  const [isExpanded, setIsExpanded] = useState(!thinkingEnded);

  useEffect(() => {
    setIsExpanded(!thinkingEnded);
  }, [thinkingEnded]);

  return (
    <div className="my-4 bg-white dark:bg-[#303030] rounded-xl border border-light-200 dark:border-dark-200 overflow-hidden">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 text-pplx-ink dark:text-pplx-offwhite hover:bg-light-secondary/70 dark:hover:bg-[#383838] transition-colors duration-150"
      >
        <div className="flex items-center gap-2">
          <Sparkles
            size={15}
            className="text-pplx-teal dark:text-pplx-cyan"
          />
          <span className="font-medium text-[13px]">
            {thinkingEnded ? 'Reasoning' : 'Thinking...'}
          </span>
        </div>
        <ChevronDown
          size={15}
          className={cn(
            'text-pplx-muted-light dark:text-pplx-muted-dark transition-transform duration-200',
            isExpanded && 'rotate-180',
          )}
        />
      </button>

      {isExpanded && (
        <div className="px-4 py-3 text-pplx-muted-light dark:text-pplx-muted-dark text-[13px] leading-relaxed border-t border-light-200 dark:border-dark-200 bg-light-secondary/40 dark:bg-[#212121]/60 whitespace-pre-wrap">
          {content}
        </div>
      )}
    </div>
  );
};

export default ThinkBox;
