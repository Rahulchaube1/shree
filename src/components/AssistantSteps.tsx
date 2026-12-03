'use client';

import {
  Sparkles,
  Search,
  FileText,
  ChevronDown,
  BookOpen,
  CheckCircle2,
} from '@/components/brand/Icons';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import { ResearchBlock, ResearchBlockSubStep } from '@/lib/types';
import { useChat } from '@/lib/hooks/useChat';
import { cn } from '@/lib/utils';

const getStepIcon = (step: ResearchBlockSubStep) => {
  if (step.type === 'reasoning') {
    return <Sparkles className="w-3.5 h-3.5" />;
  } else if (step.type === 'searching' || step.type === 'upload_searching') {
    return <Search className="w-3.5 h-3.5" />;
  } else if (
    step.type === 'search_results' ||
    step.type === 'upload_search_results'
  ) {
    return <FileText className="w-3.5 h-3.5" />;
  } else if (step.type === 'reading') {
    return <BookOpen className="w-3.5 h-3.5" />;
  }
  return null;
};

const getStepTitle = (
  step: ResearchBlockSubStep,
  isStreaming: boolean,
): string => {
  if (step.type === 'reasoning') {
    return isStreaming && !step.reasoning ? 'Planning research...' : 'Research plan';
  } else if (step.type === 'searching') {
    const queries = Array.isArray(step.searching) ? step.searching : [];
    return `Searching ${queries.length} ${queries.length === 1 ? 'query' : 'queries'}`;
  } else if (step.type === 'search_results') {
    return `Found ${step.reading.length} ${step.reading.length === 1 ? 'source' : 'sources'}`;
  } else if (step.type === 'reading') {
    return `Reading ${step.reading.length} ${step.reading.length === 1 ? 'page' : 'pages'}`;
  } else if (step.type === 'upload_searching') {
    return 'Scanning uploaded documents';
  } else if (step.type === 'upload_search_results') {
    return `Matched ${step.results.length} ${step.results.length === 1 ? 'document' : 'documents'}`;
  }
  return 'Processing';
};

const AssistantSteps = ({
  block,
  status,
  isLast,
  defaultExpanded = false,
}: {
  block: ResearchBlock;
  status: 'answering' | 'completed' | 'error';
  isLast: boolean;
  defaultExpanded?: boolean;
}) => {
  const [isExpanded, setIsExpanded] = useState(
    defaultExpanded || (isLast && status === 'answering'),
  );
  const { researchEnded, loading } = useChat();

  useEffect(() => {
    if (defaultExpanded) {
      setIsExpanded(true);
      return;
    }
    if (researchEnded && isLast) {
      setIsExpanded(false);
    } else if (status === 'answering' && isLast) {
      setIsExpanded(true);
    }
  }, [researchEnded, status, isLast, defaultExpanded]);

  if (!block || block.data.subSteps.length === 0) return null;

  const isRunning = isLast && loading && !researchEnded;

  return (
    <div className="rounded-xl bg-white dark:bg-[#303030] border border-light-200 dark:border-dark-200 overflow-hidden">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-light-secondary/70 dark:hover:bg-[#383838] transition-colors duration-150"
      >
        <div className="flex items-center gap-2">
          {isRunning ? (
            <span className="h-2 w-2 rounded-full bg-pplx-teal dark:bg-pplx-cyan animate-pulse" />
          ) : (
            <CheckCircle2
              size={14}
              className="text-pplx-teal dark:text-pplx-cyan"
            />
          )}
          <span className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite">
            {isRunning ? 'Research in progress' : 'Research steps'}
          </span>
          <span className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark">
            · {block.data.subSteps.length}{' '}
            {block.data.subSteps.length === 1 ? 'step' : 'steps'}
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

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="border-t border-light-200 dark:border-dark-200"
          >
            <div className="px-4 py-3.5 space-y-3">
              {block.data.subSteps.map((step, index) => {
                const isLastStep = index === block.data.subSteps.length - 1;
                const isStreaming = loading && isLastStep && !researchEnded;

                return (
                  <motion.div
                    key={step.id}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16 }}
                    className="flex gap-3"
                  >
                    <div className="flex flex-col items-center pt-0.5">
                      <div
                        className={cn(
                          'rounded-full p-1.5 border',
                          isStreaming
                            ? 'bg-pplx-teal/15 dark:bg-pplx-cyan/15 border-pplx-teal/40 dark:border-pplx-cyan/40 text-pplx-teal dark:text-pplx-cyan animate-pulse'
                            : 'bg-light-secondary dark:bg-[#212121] border-light-200 dark:border-dark-200 text-pplx-muted-light dark:text-pplx-muted-dark',
                        )}
                      >
                        {getStepIcon(step)}
                      </div>
                      {index < block.data.subSteps.length - 1 && (
                        <div className="w-px flex-1 min-h-[16px] bg-light-200 dark:bg-dark-200 mt-1.5" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 pb-1">
                      <p className="text-[13px] font-medium text-pplx-ink dark:text-pplx-offwhite leading-snug">
                        {getStepTitle(step, isStreaming)}
                      </p>

                      {step.type === 'reasoning' && step.reasoning && (
                        <p className="text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark mt-1 leading-relaxed">
                          {step.reasoning}
                        </p>
                      )}

                      {step.type === 'searching' &&
                        Array.isArray(step.searching) &&
                        step.searching.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {step.searching.map((query, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] bg-light-secondary dark:bg-[#212121] text-pplx-ink/80 dark:text-pplx-offwhite/80 border border-light-200 dark:border-dark-200"
                              >
                                <Search
                                  size={11}
                                  className="text-pplx-teal dark:text-pplx-cyan shrink-0"
                                />
                                <span>{query}</span>
                              </span>
                            ))}
                          </div>
                        )}

                      {(step.type === 'search_results' ||
                        step.type === 'reading') &&
                        step.reading.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {step.reading.slice(0, 5).map((result, idx) => {
                              const url = result.metadata.url || '';
                              const title = result.metadata.title || 'Source';
                              let domain = '';
                              try {
                                domain = url ? new URL(url).hostname : '';
                              } catch {
                                domain = '';
                              }
                              const faviconUrl = domain
                                ? `https://s2.googleusercontent.com/s2/favicons?domain=${domain}&sz=64`
                                : '';

                              return (
                                <a
                                  key={idx}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] bg-light-secondary dark:bg-[#212121] text-pplx-ink/80 dark:text-pplx-offwhite/80 border border-light-200 dark:border-dark-200 hover:border-pplx-teal/50 dark:hover:border-pplx-cyan/50 transition-colors max-w-[220px]"
                                >
                                  {faviconUrl && (
                                    <img
                                      src={faviconUrl}
                                      alt=""
                                      className="w-3 h-3 rounded-full shrink-0"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  )}
                                  <span className="truncate">{title}</span>
                                </a>
                              );
                            })}
                          </div>
                        )}

                      {step.type === 'upload_searching' &&
                        step.queries.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {step.queries.map((query, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] bg-light-secondary dark:bg-[#212121] text-pplx-ink/80 dark:text-pplx-offwhite/80 border border-light-200 dark:border-dark-200"
                              >
                                <Search size={11} className="text-pplx-teal dark:text-pplx-cyan" />
                                <span>{query}</span>
                              </span>
                            ))}
                          </div>
                        )}

                      {step.type === 'upload_search_results' &&
                        step.results.length > 0 && (
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {step.results.slice(0, 4).map((result, idx) => {
                              const title =
                                result.metadata?.title ||
                                result.metadata?.fileName ||
                                'Uploaded document';
                              return (
                                <div
                                  key={idx}
                                  className="flex items-center gap-2.5 rounded-lg border border-light-200 dark:border-dark-200 bg-light-secondary dark:bg-[#212121] p-2"
                                >
                                  <div className="h-7 w-7 rounded-md bg-pplx-teal/15 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan flex items-center justify-center shrink-0">
                                    <FileText className="w-4 h-4" />
                                  </div>
                                  <p className="text-[12px] text-pplx-ink dark:text-pplx-offwhite truncate">
                                    {title}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AssistantSteps;
