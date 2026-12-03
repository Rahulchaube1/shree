'use client';

/* eslint-disable @next/next/no-img-element */
import { AnswerActivity, AnswerTools } from './AnswerActivity';
import ResearchNotes, { SourceExplorer } from './ResearchNotes';
import { citedSourceIds, sourceCounts, socialReply } from '@/lib/searchNotes';
import AnswerEvidence from './AnswerEvidence';
import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import {
  Volume2,
  StopCircle,
  Pencil,
  ListPlus,
  Plus,
  Globe,
  GitBranch,
  BookOpenCheck,
  GraduationCap,
} from '@/components/brand/Icons';
import Markdown, { MarkdownToJSX, RuleType } from 'markdown-to-jsx';
import Copy from './MessageActions/Copy';
import Rewrite from './MessageActions/Rewrite';
import SearchImages from './SearchImages';
import SearchVideos from './SearchVideos';
import { useSpeech } from 'react-text-to-speech';
import ThinkBox from './ThinkBox';
import { useChat, Section } from '@/lib/hooks/useChat';
import Citation from './MessageRenderer/Citation';
import AssistantSteps from './AssistantSteps';
import { ResearchBlock } from '@/lib/types';
import Renderer from './Widgets/Renderer';
import CodeBlock from './MessageRenderer/CodeBlock';
import { QknowMark } from './PerplexityLogo';
import EvidenceVerifier from './EvidenceVerifier';
import StudyModePanel from './StudyModePanel';

const ThinkTagProcessor = ({
  children,
  thinkingEnded,
}: {
  children: React.ReactNode;
  thinkingEnded: boolean;
}) => {
  return (
    <ThinkBox content={children as string} thinkingEnded={thinkingEnded} />
  );
};

const MessageBox = ({
  section,
  isLast,
}: {
  section: Section;
  isLast: boolean;
}) => {
  const {
    loading,
    sendMessage,
    rewrite,
    researchEnded,
    chatHistory,
    chatModelProvider,
  } = useChat();

  const [activeTab, setActiveTab] = useState<
    'answer' | 'sources' | 'steps' | 'verify' | 'study'
  >('answer');

  const parsedMessage = section.parsedTextBlocks.join('\n\n');
  const speechMessage = section.speechMessage || '';
  const thinkingEnded = section.thinkingEnded;

  const sourceBlocks = section.message.responseBlocks.filter(
    (block): block is typeof block & { type: 'source' } =>
      block.type === 'source',
  );
  const sources = sourceBlocks.flatMap((block) => block.data);
  const rawText = section.message.responseBlocks
    .flatMap((b) => (b.type === 'text' ? [b.data] : []))
    .join('\n\n');
  const { cited: citedCount, total: sourceCount } = sourceCounts(
    sources,
    citedSourceIds(rawText, sources),
  );
  const simpleTurn = !sources.length && !!socialReply(section.message.query);

  const researchBlocks = section.message.responseBlocks.filter(
    (block): block is ResearchBlock =>
      block.type === 'research' && block.data.subSteps.length > 0,
  );
  const settings = section.message.responseBlocks.find(
    (block) => block.type === 'research' && block.data.settings,
  );
  const researchSettings =
    settings?.type === 'research' ? settings.data.settings : undefined;
  const totalSteps = researchBlocks.reduce(
    (acc, b) => acc + b.data.subSteps.length,
    0,
  );

  const hasContent = section.parsedTextBlocks.length > 0;
  const isComplete = hasContent && !(loading && isLast);

  const { speechStatus, start, stop } = useSpeech({ text: speechMessage });

  const markdownOverrides: MarkdownToJSX.Options = {
    renderRule(next, node, _renderChildren, state) {
      if (node.type === RuleType.codeInline) {
        return <code key={state.key}>{node.text}</code>;
      }

      if (node.type === RuleType.codeBlock) {
        return (
          <CodeBlock key={state.key} language={node.lang || ''}>
            {node.text}
          </CodeBlock>
        );
      }

      return next();
    },
    overrides: {
      think: {
        component: ThinkTagProcessor,
        props: {
          thinkingEnded: thinkingEnded,
        },
      },
      citation: {
        component: Citation,
      },
    },
  };

  return (
    <article className="q-turn">
      <div className="q-user-turn">
        <h2>{section.message.query}</h2>
        <button
          type="button"
          title="Edit as a new message"
          aria-label="Edit as a new message"
          onClick={() =>
            window.dispatchEvent(
              new CustomEvent('qknow:edit-prompt', {
                detail: section.message.query,
              }),
            )
          }
        >
          <Pencil size={14} />
        </button>
      </div>
      <div className="q-assistant-turn">
        <div className="q-answer-stack">
          <div className="q-answer-tabs" aria-label="Answer and research tools">
            <button
              type="button"
              onClick={() => setActiveTab('answer')}
              className={cn(
                'relative flex items-center gap-2 pb-2.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0',
                activeTab === 'answer'
                  ? 'text-pplx-ink dark:text-pplx-offwhite'
                  : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite',
              )}
            >
              <QknowMark
                size={22}
                className={cn(
                  activeTab === 'answer' ? 'opacity-100' : 'opacity-75',
                  isLast && loading ? 'animate-pulse' : '',
                )}
              />
              <span>Qknows</span>
              {activeTab === 'answer' && (
                <span className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-pplx-teal dark:bg-pplx-cyan" />
              )}
            </button>

            {sources.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('sources')}
                className={cn(
                  'relative flex items-center gap-1.5 pb-2.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0',
                  activeTab === 'sources'
                    ? 'text-pplx-ink dark:text-pplx-offwhite'
                    : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                )}
              >
                <Globe size={14} />
                <span>Sources</span>
                <span className="px-1.5 py-0.5 text-[11px] rounded-full bg-light-secondary dark:bg-dark-secondary text-pplx-muted-light dark:text-pplx-muted-dark tabular-nums">
                  {sourceCount}
                </span>
                {activeTab === 'sources' && (
                  <span className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-pplx-teal dark:bg-pplx-cyan" />
                )}
              </button>
            )}

            {totalSteps > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('steps')}
                className={cn(
                  'relative flex items-center gap-1.5 pb-2.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0',
                  activeTab === 'steps'
                    ? 'text-pplx-ink dark:text-pplx-offwhite'
                    : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                )}
              >
                <GitBranch size={14} />
                <span>Steps</span>
                <span className="px-1.5 py-0.5 text-[11px] rounded-full bg-light-secondary dark:bg-dark-secondary text-pplx-muted-light dark:text-pplx-muted-dark tabular-nums">
                  {totalSteps}
                </span>
                {activeTab === 'steps' && (
                  <span className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-pplx-teal dark:bg-pplx-cyan" />
                )}
              </button>
            )}

            {isComplete && sources.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('verify')}
                className={cn(
                  'relative flex items-center gap-1.5 pb-2.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0',
                  activeTab === 'verify'
                    ? 'text-pplx-ink dark:text-pplx-offwhite'
                    : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                )}
              >
                <BookOpenCheck
                  size={14}
                  className={
                    activeTab === 'verify'
                      ? 'text-pplx-teal dark:text-pplx-cyan'
                      : ''
                  }
                />
                <span>Citation matches</span>
                {activeTab === 'verify' && (
                  <span className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-pplx-teal dark:bg-pplx-cyan" />
                )}
              </button>
            )}

            {isComplete && !simpleTurn && (
              <button
                type="button"
                onClick={() => setActiveTab('study')}
                className={cn(
                  'relative flex items-center gap-1.5 pb-2.5 text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0',
                  activeTab === 'study'
                    ? 'text-pplx-ink dark:text-pplx-offwhite'
                    : 'text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-ink dark:hover:text-pplx-offwhite',
                )}
              >
                <GraduationCap
                  size={14}
                  className={
                    activeTab === 'study'
                      ? 'text-pplx-teal dark:text-pplx-cyan'
                      : ''
                  }
                />
                <span>Study</span>
                {activeTab === 'study' && (
                  <span className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-pplx-teal dark:bg-pplx-cyan" />
                )}
              </button>
            )}
          </div>

          {/* TAB 1: ANSWER */}
          {activeTab === 'answer' && (
            <>
              {loading && isLast && section.message.status === 'answering' && (
                <AnswerActivity
                  started={section.message.createdAt}
                  blocks={researchBlocks}
                  sources={sources}
                  writing={researchEnded}
                  text={speechMessage}
                />
              )}
              {loading &&
                isLast &&
                researchBlocks.map((researchBlock) => (
                  <AssistantSteps
                    key={researchBlock.id}
                    block={researchBlock}
                    status={section.message.status}
                    isLast={isLast}
                  />
                ))}

              {section.message.status === 'error' && (
                <div
                  role="alert"
                  className="rounded-xl border border-dark-200 p-3 text-sm"
                >
                  {section.message.error ||
                    'Qknows could not finish this reply.'}{' '}
                  <button
                    type="button"
                    className="underline"
                    onClick={() => rewrite(section.message.messageId)}
                  >
                    Retry answer
                  </button>
                  {chatModelProvider.key !== 'free-auto' && (
                    <button
                      type="button"
                      className="underline ml-3"
                      disabled={loading}
                      onClick={() =>
                        rewrite(section.message.messageId, {
                          providerId: 'everestq',
                          key: 'free-auto',
                        })
                      }
                    >
                      Retry with Qknows Free
                    </button>
                  )}
                </div>
              )}
              {/* Live Widgets (Weather, Stock, Calculation) */}
              {section.widgets.length > 0 && (
                <Renderer widgets={section.widgets} />
              )}

              {/* Synthesized Cited Markdown Answer */}
              {hasContent && (
                <div className="flex flex-col">
                  <Markdown
                    className="pplx-prose max-w-none break-words"
                    options={markdownOverrides}
                  >
                    {parsedMessage}
                  </Markdown>
                  <AnswerEvidence
                    facts={section.message.responseBlocks.flatMap((block) =>
                      block.type === 'evidence' ? block.data : [],
                    )}
                  />

                  {section.message.status === 'completed' &&
                    (sources.length > 0 || researchSettings) && (
                      <ResearchNotes
                        question={section.message.query}
                        text={rawText}
                        sources={sources}
                        settings={researchSettings}
                        disabled={loading}
                        investigate={() =>
                          void sendMessage(
                            section.message.query,
                            undefined,
                            false,
                            undefined,
                            {
                              mode: 'quality',
                              filters: researchSettings?.filters,
                            },
                          )
                        }
                      />
                    )}

                  {/* Action Row */}
                  {!(loading && isLast) && (
                    <div className="flex flex-row flex-wrap items-center justify-between gap-2 w-full pt-4 mt-2 border-t border-light-200/70 dark:border-dark-200/70">
                      <div className="flex flex-row items-center gap-1 -ml-1.5">
                        <Rewrite
                          rewrite={rewrite}
                          messageId={section.message.messageId}
                        />
                        <Copy
                          initialMessage={parsedMessage}
                          section={section}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (speechStatus === 'started') {
                              stop();
                            } else {
                              start();
                            }
                          }}
                          title={
                            speechStatus === 'started'
                              ? 'Stop reading'
                              : 'Listen to answer'
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-pplx-muted-light dark:text-pplx-muted-dark rounded-lg hover:bg-light-secondary dark:hover:bg-[#383838] hover:text-pplx-ink dark:hover:text-pplx-offwhite transition-colors text-xs font-medium"
                        >
                          {speechStatus === 'started' ? (
                            <>
                              <StopCircle
                                size={14}
                                className="text-pplx-teal dark:text-pplx-cyan"
                              />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 size={14} />
                              <span>Listen</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        {sources.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('sources')}
                            className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-teal dark:hover:text-pplx-cyan transition-colors"
                          >
                            {citedCount}{' '}
                            {citedCount === 1 ? 'source' : 'sources'} cited
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {section.message.status === 'completed' && !simpleTurn && (
                    <AnswerTools
                      question={section.message.query}
                      text={rawText}
                      sources={sources}
                      disabled={loading}
                      ask={(q) => void sendMessage(q)}
                    />
                  )}
                  {/* Related Follow-Ups */}
                  {isLast &&
                    section.suggestions &&
                    section.suggestions.length > 0 &&
                    hasContent &&
                    !loading && (
                      <div className="mt-7 pt-5 border-t border-light-200 dark:border-dark-200">
                        <div className="flex flex-row items-center gap-2 mb-2.5">
                          <ListPlus
                            className="text-pplx-ink dark:text-pplx-offwhite"
                            size={18}
                          />
                          <h3 className="text-pplx-ink dark:text-pplx-offwhite font-medium text-[17px] tracking-[-0.01em]">
                            Related
                          </h3>
                        </div>
                        <div className="divide-y divide-light-200/70 dark:divide-dark-200/70">
                          {section.suggestions.map(
                            (suggestion: string, i: number) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => sendMessage(suggestion)}
                                className="group w-full py-3.5 text-left transition-colors duration-150 flex items-center justify-between gap-4"
                              >
                                <p className="text-[14.5px] font-medium text-pplx-ink/85 dark:text-pplx-offwhite/85 group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors leading-snug">
                                  {suggestion}
                                </p>
                                <Plus
                                  size={17}
                                  className="text-pplx-muted-light dark:text-pplx-muted-dark group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors shrink-0"
                                />
                              </button>
                            ),
                          )}
                        </div>
                      </div>
                    )}
                </div>
              )}
            </>
          )}

          {/* TAB 2: EXPANDED SOURCES VIEW */}
          {activeTab === 'sources' && (
            <SourceExplorer
              question={section.message.query}
              text={rawText}
              sources={sources}
            />
          )}

          {/* TAB 3: FULL PRO SEARCH STEPS */}
          {activeTab === 'steps' && (
            <div className="space-y-3">
              {researchBlocks.map((researchBlock) => (
                <AssistantSteps
                  key={`tab-${researchBlock.id}`}
                  block={researchBlock}
                  status={section.message.status}
                  isLast={isLast}
                  defaultExpanded
                />
              ))}
            </div>
          )}

          {/* TAB 4: VERIFY CLAIMS & PROOF AUDITOR */}
          {activeTab === 'verify' && (
            <EvidenceVerifier
              query={section.message.query}
              markdownText={rawText}
              sources={sources}
              disabled={loading}
              onRedTeam={(prompt) => {
                setActiveTab('answer');
                sendMessage(prompt);
              }}
            />
          )}

          {/* TAB 5: INTERACTIVE STUDY MODE (FLASHCARDS & QUIZ) */}
          {activeTab === 'study' && (
            <StudyModePanel
              query={section.message.query}
              markdownText={rawText}
              sources={sources}
            />
          )}
        </div>

        {/* Right Rail Sticky Media Column */}
        {isComplete && !simpleTurn && activeTab === 'answer' && (
          <details className="q-media">
            <summary>Find related images and videos</summary>
            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <SearchImages
                query={section.message.query}
                chatHistory={chatHistory}
                messageId={section.message.messageId}
              />
              <SearchVideos
                chatHistory={chatHistory}
                query={section.message.query}
                messageId={section.message.messageId}
              />
            </div>
          </details>
        )}
      </div>
    </article>
  );
};

export default MessageBox;
