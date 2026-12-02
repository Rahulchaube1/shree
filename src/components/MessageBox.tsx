'use client';

/* eslint-disable @next/next/no-img-element */
import { AnswerActivity, AnswerTools } from './AnswerActivity';
import { attachmentURL } from '@/lib/uploads/formats';
import AnswerEvidence from './AnswerEvidence';
import React, { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  Volume2,
  StopCircle,
  Pencil,
  ListPlus,
  Plus,
  Globe,
  GitBranch,
  ExternalLink,
  File,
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
import EvidenceVerifier, { TrustTierBadge } from './EvidenceVerifier';
import StudyModePanel from './StudyModePanel';
import { verifyAnswerClaims } from '@/lib/trustScore';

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

const getCleanDomain = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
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

  const researchBlocks = section.message.responseBlocks.filter(
    (block): block is ResearchBlock =>
      block.type === 'research' && block.data.subSteps.length > 0,
  );
  const totalSteps = researchBlocks.reduce(
    (acc, b) => acc + b.data.subSteps.length,
    0,
  );

  const hasContent = section.parsedTextBlocks.length > 0;
  const isComplete = hasContent && !(loading && isLast);

  const verificationSummary = useMemo(() => {
    if (!isComplete || sources.length === 0) return null;
    return verifyAnswerClaims(parsedMessage, sources);
  }, [isComplete, parsedMessage, sources]);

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
                  {sources.length}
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
                {verificationSummary && (
                  <span className="px-1.5 py-0.5 text-[10.5px] font-semibold rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {verificationSummary.overallScore}%
                  </span>
                )}
                {activeTab === 'verify' && (
                  <span className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-pplx-teal dark:bg-pplx-cyan" />
                )}
              </button>
            )}

            {isComplete && (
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
                        {verificationSummary && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('verify')}
                            className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 dark:text-emerald-300 hover:underline"
                          >
                            <BookOpenCheck size={13} />
                            <span>
                              {verificationSummary.overallScore}% word overlap
                            </span>
                          </button>
                        )}
                        {sources.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('sources')}
                            className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark hover:text-pplx-teal dark:hover:text-pplx-cyan transition-colors"
                          >
                            {sources.length} {sources.length === 1 ? 'source' : 'sources'} cited
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {section.message.status === 'completed' && (
                    <AnswerTools
                      question={section.message.query}
                      text={section.message.responseBlocks
                        .flatMap((b) => (b.type === 'text' ? [b.data] : []))
                        .join('\n\n')}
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
            <div className="space-y-2.5">
              {sources.map((source, i) => {
                const isFile = source.metadata.url?.includes('file_id://');
                const domain = isFile
                  ? 'Uploaded File'
                  : getCleanDomain(source.metadata.url);
                return (
                  <a
                    key={i}
                    href={attachmentURL(source.metadata.url || '')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block rounded-xl p-3.5 bg-white dark:bg-[#303030] border border-light-200 dark:border-dark-200 hover:border-pplx-teal/50 dark:hover:border-pplx-cyan/50 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-light-secondary dark:bg-[#383838] text-[11px] font-semibold text-pplx-muted-light dark:text-pplx-muted-dark shrink-0">
                          {i + 1}
                        </span>
                        {isFile ? (
                          <File size={14} className="text-pplx-teal shrink-0" />
                        ) : (
                          <img
                            src={`https://s2.googleusercontent.com/s2/favicons?domain_url=${source.metadata.url}`}
                            width={14}
                            height={14}
                            alt=""
                            className="rounded-full h-3.5 w-3.5 shrink-0"
                          />
                        )}
                        <span className="text-[12px] text-pplx-muted-light dark:text-pplx-muted-dark truncate">
                          {domain}
                        </span>
                        <TrustTierBadge url={source.metadata.url} compact />
                      </div>
                      <ExternalLink
                        size={13}
                        className="text-pplx-muted-light dark:text-pplx-muted-dark opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                      />
                    </div>
                    <h4 className="text-[14px] font-medium text-pplx-ink dark:text-pplx-offwhite group-hover:text-pplx-teal dark:group-hover:text-pplx-cyan transition-colors line-clamp-1">
                      {source.metadata.title}
                    </h4>
                    {source.content && (
                      <p className="text-[12.5px] text-pplx-muted-light dark:text-pplx-muted-dark line-clamp-2 mt-1 leading-relaxed">
                        {source.content}
                      </p>
                    )}
                  </a>
                );
              })}
            </div>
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
              markdownText={parsedMessage}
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
              markdownText={parsedMessage}
              sources={sources}
            />
          )}
        </div>

        {/* Right Rail Sticky Media Column */}
        {isComplete && activeTab === 'answer' && (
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
