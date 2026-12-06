'use client';

/* eslint-disable @next/next/no-img-element */
import { AnswerActivity, AnswerTools } from './AnswerActivity';
import ResearchNotes, { SourceExplorer } from './ResearchNotes';
import { citedSourceIds, sourceCounts, socialReply } from '@/lib/searchNotes';
import AnswerEvidence from './AnswerEvidence';
import React, { useId, useMemo, useState } from 'react';
import AnswerTabs, { type AnswerView } from './AnswerTabs';
import DeepResearchPanel from './DeepResearchPanel';
import MessageSources from './MessageSources';
import {
  AnswerKeyFigures,
  AnswerMetaBar,
  AnswerSectorBridge,
  SelectionAskWrapper,
} from './AnswerIntelligence';
import { analyzeAnswer, slugifyHeading } from '@/lib/answerInsights';

import {
  Volume2,
  StopCircle,
  Pencil,
  ListPlus,
  Plus,
} from '@/components/brand/Icons';
import Markdown, { MarkdownToJSX, RuleType } from 'markdown-to-jsx';
import Copy from './MessageActions/Copy';
import Rewrite from './MessageActions/Rewrite';
import SearchImages from './SearchImages';
import SearchVideos from './SearchVideos';
import { useSpeech } from 'react-text-to-speech';
import ThinkBox from './ThinkBox';
import { useChat, Section } from '@/lib/hooks/useChat';
import Citation, { CitationSourcesContext } from './MessageRenderer/Citation';
import AssistantSteps from './AssistantSteps';
import { ResearchBlock } from '@/lib/types';
import Renderer from './Widgets/Renderer';
import CodeBlock from './MessageRenderer/CodeBlock';
import EvidenceVerifier from './EvidenceVerifier';
import StudyModePanel from './StudyModePanel';

import AnswerMapCard from './AnswerMapCard';
import AnswerVerticals from './AnswerVerticals';
import {
  InlineVisualStrip,
  KnowledgePanelCard,
  PeopleAlsoAsk,
} from './AnswerGoogleFeatures';
import { getVerticalTabsForQuery, type VerticalKey } from '@/lib/verticalIntent';

const VERTICAL_KEYS = new Set<string>([
  'photos',
  'videos',
  'news',
  'short-videos',
  'shopping',
  'forums',
  'books',
  'web',
  'maps',
]);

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

function textFromChildren(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textFromChildren).join('');
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return textFromChildren(props.children);
  }
  return '';
}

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

  const [chosenTab, setActiveTab] = useState<AnswerView | null>(null);
  const tabId = useId();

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
  const team = settings?.type === 'research' ? settings.data.team : undefined;
  const activeTab = chosenTab || (team ? 'deep' : 'answer');
  const totalSteps = researchBlocks.reduce(
    (acc, b) => acc + b.data.subSteps.length,
    0,
  );

  const hasContent = section.parsedTextBlocks.length > 0;
  const isComplete = hasContent && !(loading && isLast);

  const analysis = useMemo(
    () => analyzeAnswer(section.message.query, rawText, sources),
    [section.message.query, rawText, sources],
  );

  const { mapIntent, primaryTabs, moreTabs } = useMemo(
    () => getVerticalTabsForQuery(section.message.query),
    [section.message.query],
  );

  const { speechStatus, start, stop } = useSpeech({ text: speechMessage });

  const headingSlugCounts = new Map<string, number>();
  const makeHeading =
    (Tag: 'h2' | 'h3' | 'h4') =>
    ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => {
      const base = slugifyHeading(textFromChildren(children));
      const seen = headingSlugCounts.get(base) || 0;
      headingSlugCounts.set(base, seen + 1);
      const id = seen ? `${base}-${seen + 1}` : base;
      return (
        <Tag id={id} {...props}>
          {children}
        </Tag>
      );
    };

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
      h2: { component: makeHeading('h2') },
      h3: { component: makeHeading('h3') },
      h4: { component: makeHeading('h4') },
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
          <AnswerTabs
            id={tabId}
            selected={activeTab}
            select={setActiveTab}
            sources={sourceCount}
            steps={totalSteps}
            complete={isComplete}
            simple={simpleTurn}
            running={!!team && team.phase !== 'ready'}
            primaryVerticals={primaryTabs}
            moreVerticals={moreTabs}
          />
          <div
            className="q-answer-view"
            role="tabpanel"
            id={tabId + '-panel'}
            aria-labelledby={tabId + '-' + activeTab}
          >
            {section.message.status === 'error' && (
              <div
                role="alert"
                className="rounded-xl border border-dark-200 p-3 text-sm"
              >
                {section.message.error || 'Qknows could not finish this reply.'}{' '}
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
            {activeTab === 'deep' && (
              <DeepResearchPanel
                question={section.message.query}
                report={team}
                answer={rawText}
                sources={sources}
                filters={researchSettings?.filters}
                busy={loading}
                complete={section.message.status === 'completed'}
                failed={section.message.status === 'error'}
                onStart={(q) =>
                  void sendMessage(q, undefined, false, undefined, {
                    mode: 'quality',
                    filters: researchSettings?.filters,
                  })
                }
              >
                {hasContent && (
                  <CitationSourcesContext.Provider value={sources}>
                    <Markdown
                      className="pplx-prose max-w-none break-words"
                      options={markdownOverrides}
                    >
                      {parsedMessage}
                    </Markdown>
                  </CitationSourcesContext.Provider>
                )}
                {hasContent && (
                  <AnswerEvidence
                    facts={section.message.responseBlocks.flatMap((b) =>
                      b.type === 'evidence' ? b.data : [],
                    )}
                  />
                )}
              </DeepResearchPanel>
            )}
            {/* TAB 1: ANSWER */}
            {activeTab === 'answer' && (
              <>
                {loading &&
                  isLast &&
                  section.message.status === 'answering' && (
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

                {/* Top Visual Source Strip with Publisher Logos & Verified Badges */}
                {sources.length > 0 && (
                  <div className="mb-4">
                    <MessageSources
                      sources={sources}
                      onOpenAllSources={() => setActiveTab('sources')}
                    />
                  </div>
                )}

                {/* Live Widgets (Weather, Stock, Calculation) */}
                {section.widgets.length > 0 && (
                  <Renderer widgets={section.widgets} />
                )}

                {/* Synthesized Cited Markdown Answer */}
                {hasContent && (
                  <div className="flex flex-col">
                    {isComplete && !simpleTurn && (
                      <AnswerMetaBar
                        analysis={analysis}
                        onOpenSources={() => setActiveTab('sources')}
                        onOpenVerify={() => setActiveTab('verify')}
                      />
                    )}

                    <CitationSourcesContext.Provider value={sources}>
                      <SelectionAskWrapper
                        question={section.message.query}
                        disabled={loading}
                        onAsk={(prompt) => void sendMessage(prompt)}
                      >
                        <Markdown
                          className="pplx-prose max-w-none break-words"
                          options={markdownOverrides}
                        >
                          {parsedMessage}
                        </Markdown>
                      </SelectionAskWrapper>
                    </CitationSourcesContext.Provider>

                    {/* Conditional Interactive Area Map — shown ONLY for map/place/geographic queries */}
                    {isComplete && !simpleTurn && mapIntent.isMapQuery && (
                      <AnswerMapCard
                        placeQuery={mapIntent.placeQuery}
                        compact
                      />
                    )}

                    {/* Google-style Knowledge Panel (Entity Portrait, Subtitle & Quick Facts) */}
                    {isComplete && !simpleTurn && (
                      <KnowledgePanelCard query={section.message.query} />
                    )}

                    {isComplete && !simpleTurn && (
                      <AnswerKeyFigures analysis={analysis} />
                    )}

                    {/* Inline Visual Strip related to question */}
                    {isComplete && !simpleTurn && (
                      <InlineVisualStrip
                        query={section.message.query}
                        chatHistory={chatHistory}
                        onOpenImagesTab={() => setActiveTab('photos')}
                      />
                    )}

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

                    {/* Google-style Expandable People Also Ask */}
                    {isComplete && !simpleTurn && sources.length > 0 && (
                      <PeopleAlsoAsk
                        query={section.message.query}
                        sources={sources}
                        onAsk={(q) => void sendMessage(q)}
                      />
                    )}

                    {isComplete && !simpleTurn && (
                      <AnswerSectorBridge analysis={analysis} />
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

            {/* LIVE CONTEXTUAL VERTICAL TABS (Photos, Videos, News, Books, Shopping, Forums, Conditional Maps) */}
            {VERTICAL_KEYS.has(activeTab) && (
              <AnswerVerticals
                type={activeTab as VerticalKey}
                query={section.message.query}
                placeQuery={mapIntent.placeQuery}
                chatHistory={chatHistory}
              />
            )}
          </div>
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
