'use client';

import React, { useMemo, useState } from 'react';
import {
  GraduationCap,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Sparkles,
  BookOpen,
} from '@/components/brand/Icons';
import { Chunk } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Flashcard {
  front: string;
  back: string;
  sourceTitle?: string;
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const cleanPlainText = (raw: string) =>
  raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<citation[^>]*>\d+<\/citation>/gi, '')
    .replace(/\[\d+\]/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^>.*$/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

const buildStudyMaterials = (
  query: string,
  markdownText: string,
  sources: Chunk[],
): { flashcards: Flashcard[]; quiz: QuizQuestion[] } => {
  const flashcards: Flashcard[] = [];
  const quiz: QuizQuestion[] = [];

  // 1. Extract bullet takeaways ("- **Topic**: summary")
  const bulletRegex = /^[-*•]\s+\*\*([^*]+)\*\*:\s*(.+)$/gm;
  let match: RegExpExecArray | null;
  const parsedFacts: { title: string; detail: string }[] = [];

  while ((match = bulletRegex.exec(markdownText)) !== null) {
    const title = match[1].trim();
    const detail = cleanPlainText(match[2]);
    if (title.length > 3 && detail.length > 20) {
      parsedFacts.push({ title, detail });
    }
  }

  // Fallback to sentence extraction from answer + sources
  if (parsedFacts.length < 3) {
    for (const src of sources.slice(0, 6)) {
      const title = (src.metadata?.title || 'Key Concept')
        .replace(/\s+[—–-]\s+Wikipedia$/i, '')
        .trim();
      const firstSentence = (src.content || '')
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .find((s) => s.length > 35);
      if (firstSentence && !parsedFacts.some((f) => f.title === title)) {
        parsedFacts.push({ title, detail: firstSentence.slice(0, 220) });
      }
    }
  }

  // Build Flashcards
  const leadParagraph = cleanPlainText(
    markdownText
      .split(/\n\n+/)
      .find((p) => !p.trim().startsWith('#') && !p.trim().startsWith('>') && p.trim().length > 50) ||
      '',
  );

  if (leadParagraph) {
    flashcards.push({
      front: `Core Summary: ${query}`,
      back: leadParagraph.slice(0, 280),
      sourceTitle: sources[0]?.metadata?.title,
    });
  }

  for (const fact of parsedFacts.slice(0, 6)) {
    flashcards.push({
      front: `What is the key role or finding of "${fact.title}" in relation to ${query}?`,
      back: fact.detail,
      sourceTitle: fact.title,
    });
  }

  if (flashcards.length === 0) {
    flashcards.push({
      front: query,
      back: cleanPlainText(markdownText).slice(0, 260) || 'Review the thread answer above.',
    });
  }

  // Build Self-Check Multiple-Choice Quiz
  const pool = parsedFacts.slice(0, 4);
  pool.forEach((fact, idx) => {
    const distractors = parsedFacts
      .filter((_, j) => j !== idx)
      .map((other) => other.detail.slice(0, 120))
      .slice(0, 3);

    while (distractors.length < 3) {
      const fillers = [
        'It operates entirely offline with no external empirical validation.',
        'It was deprecated prior to 2010 and replaced by analog systems.',
        'It only applies to legacy mainframe databases and has no modern equivalent.',
      ];
      distractors.push(fillers[distractors.length % fillers.length]);
    }

    const correctOption = fact.detail.slice(0, 120);
    const options = [...distractors];
    const insertPos = (idx + 1) % 4;
    options.splice(insertPos, 0, correctOption);

    quiz.push({
      question: `Which statement accurately describes "${fact.title}"?`,
      options,
      correctIndex: insertPos,
      explanation: fact.detail,
    });
  });

  return { flashcards, quiz };
};

interface StudyModePanelProps {
  query: string;
  markdownText: string;
  sources: Chunk[];
}

const StudyModePanel = ({
  query,
  markdownText,
  sources,
}: StudyModePanelProps) => {
  const [subMode, setSubMode] = useState<'flashcards' | 'quiz'>('flashcards');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState<Set<number>>(new Set());
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<number, number>
  >({});

  const { flashcards, quiz } = useMemo(
    () => buildStudyMaterials(query, markdownText, sources),
    [query, markdownText, sources],
  );

  const currentCard = flashcards[cardIndex] || flashcards[0];

  const handleNextCard = () => {
    setFlipped(false);
    setCardIndex((prev) => (prev + 1) % flashcards.length);
  };

  const handlePrevCard = () => {
    setFlipped(false);
    setCardIndex((prev) => (prev - 1 + flashcards.length) % flashcards.length);
  };

  const toggleMastered = () => {
    setMastered((prev) => {
      const next = new Set(prev);
      if (next.has(cardIndex)) next.delete(cardIndex);
      else next.add(cardIndex);
      return next;
    });
  };

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = quiz.filter(
    (q, idx) => selectedAnswers[idx] === q.correctIndex,
  ).length;

  return (
    <div className="space-y-4">
      {/* Header & Sub-tab switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan shrink-0">
            <GraduationCap size={19} />
          </div>
          <div>
            <h3 className="text-[14.5px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
              Qknows Study Mode
            </h3>
            <p className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark">
              Active recall flashcards &amp; comprehension check generated from
              this thread
            </p>
          </div>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-light-secondary dark:bg-[#212121] border border-light-200 dark:border-[#383838] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubMode('flashcards')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors',
              subMode === 'flashcards'
                ? 'bg-white dark:bg-[#383838] text-pplx-teal dark:text-pplx-cyan shadow-sm'
                : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite',
            )}
          >
            <BookOpen size={13} />
            <span>Flashcards ({flashcards.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode('quiz')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors',
              subMode === 'quiz'
                ? 'bg-white dark:bg-[#383838] text-pplx-teal dark:text-pplx-cyan shadow-sm'
                : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite',
            )}
          >
            <Sparkles size={13} />
            <span>Self-Check Quiz ({quiz.length})</span>
          </button>
        </div>
      </div>

      {/* FLASHCARDS MODE */}
      {subMode === 'flashcards' && currentCard && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark px-1">
            <span>
              Card {cardIndex + 1} of {flashcards.length}
            </span>
            <span>
              Mastered: {mastered.size} / {flashcards.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="w-full min-h-[190px] rounded-2xl border border-light-200 dark:border-[#424242] bg-white dark:bg-[#303030] hover:border-pplx-teal/60 dark:hover:border-pplx-cyan/60 p-6 text-left flex flex-col justify-between transition-all shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  'px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider',
                  flipped
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-pplx-teal/10 dark:bg-pplx-cyan/15 text-pplx-teal dark:text-pplx-cyan',
                )}
              >
                {flipped ? 'Answer / Explanation' : 'Prompt'}
              </span>
              <span className="text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
                Click card to flip
              </span>
            </div>

            <div className="my-5">
              <p
                className={cn(
                  'leading-relaxed',
                  flipped
                    ? 'text-[14.5px] text-pplx-ink/90 dark:text-pplx-offwhite/90'
                    : 'text-[17px] font-medium text-pplx-ink dark:text-pplx-offwhite',
                )}
              >
                {flipped ? currentCard.back : currentCard.front}
              </p>
            </div>

            <div className="flex items-center justify-between text-[11.5px] text-pplx-muted-light dark:text-pplx-muted-dark">
              <span className="truncate">
                {currentCard.sourceTitle
                  ? `Source: ${currentCard.sourceTitle}`
                  : 'Qknows Thread Card'}
              </span>
              {mastered.has(cardIndex) && (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 size={13} /> Mastered
                </span>
              )}
            </div>
          </button>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevCard}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] text-[12.5px] font-medium text-pplx-ink dark:text-pplx-offwhite hover:border-pplx-teal/50 transition-colors"
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <button
                type="button"
                onClick={handleNextCard}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] text-[12.5px] font-medium text-pplx-ink dark:text-pplx-offwhite hover:border-pplx-teal/50 transition-colors"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={toggleMastered}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium border transition-colors',
                mastered.has(cardIndex)
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-light-secondary dark:bg-[#383838] text-pplx-ink dark:text-pplx-offwhite border-light-200 dark:border-[#424242]',
              )}
            >
              <CheckCircle2 size={14} />
              <span>
                {mastered.has(cardIndex) ? 'Mastered' : 'Mark as Known'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* SELF-CHECK QUIZ MODE */}
      {subMode === 'quiz' && (
        <div className="space-y-3">
          {quiz.length === 0 ? (
            <div className="rounded-xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-5 text-center text-[13px] text-pplx-muted-light dark:text-pplx-muted-dark">
              Need more structured source findings to generate quiz questions.
            </div>
          ) : (
            <>
              {answeredCount === quiz.length && (
                <div className="flex items-center justify-between rounded-xl bg-pplx-teal/10 dark:bg-pplx-cyan/15 border border-pplx-teal/30 dark:border-pplx-cyan/30 px-4 py-3">
                  <p className="text-[13.5px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                    Quiz Complete: {correctCount} / {quiz.length} correct (
                    {Math.round((correctCount / quiz.length) * 100)}%)
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedAnswers({})}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white dark:bg-[#303030] text-[12px] font-medium text-pplx-teal dark:text-pplx-cyan border border-pplx-teal/30"
                  >
                    <RotateCcw size={12} /> Retry Quiz
                  </button>
                </div>
              )}

              {quiz.map((q, qIdx) => {
                const chosen = selectedAnswers[qIdx];
                const hasAnswered = chosen !== undefined;
                return (
                  <div
                    key={qIdx}
                    className="rounded-xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] p-4 space-y-2.5"
                  >
                    <p className="text-[13.5px] font-semibold text-pplx-ink dark:text-pplx-offwhite">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = chosen === optIdx;
                        const isRight = optIdx === q.correctIndex;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={hasAnswered}
                            onClick={() =>
                              setSelectedAnswers((prev) => ({
                                ...prev,
                                [qIdx]: optIdx,
                              }))
                            }
                            className={cn(
                              'w-full flex items-start justify-between gap-2 text-left px-3 py-2 rounded-lg border text-[12.5px] transition-colors',
                              !hasAnswered
                                ? 'bg-light-secondary/40 dark:bg-[#212121] border-light-200 dark:border-[#424242] hover:border-pplx-teal/60 dark:hover:border-pplx-cyan/60 text-pplx-ink dark:text-pplx-offwhite'
                                : isRight
                                  ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-800 dark:text-emerald-200 font-medium'
                                  : isSelected
                                    ? 'bg-rose-500/12 border-rose-500/40 text-rose-800 dark:text-rose-200'
                                    : 'bg-light-secondary/30 dark:bg-[#212121]/50 border-light-200/60 dark:border-dark-200/60 text-pplx-muted-light dark:text-pplx-muted-dark opacity-70',
                            )}
                          >
                            <span>{opt}</span>
                            {hasAnswered && isRight && (
                              <CheckCircle2
                                size={15}
                                className="text-emerald-500 shrink-0 mt-0.5"
                              />
                            )}
                            {hasAnswered && isSelected && !isRight && (
                              <XCircle
                                size={15}
                                className="text-rose-500 shrink-0 mt-0.5"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default StudyModePanel;
