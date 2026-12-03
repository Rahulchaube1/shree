import { ActionOutput, ResearcherInput, ResearcherOutput } from '../types';
import { ActionRegistry } from './actions';
import { getResearcherPrompt } from '@/lib/prompts/search/researcher';
import SessionManager from '@/lib/session';
import { Message, ReasoningResearchBlock } from '@/lib/types';
import formatChatHistoryAsString from '@/lib/utils/formatHistory';
import { defaultFilters } from '@/lib/searchNotes';
import {
  investigate,
  linkedPages,
  type ResearchServices,
} from '../investigate';
import { runDeepResearch } from '../deepResearch';
import { researchDecisions } from '../researchDecisions';
import { searchSearxng, type SearxngSearchOptions } from '@/lib/searxng';
import Scraper from '@/lib/scraper';
import type { ResearchBlock } from '@/lib/types';
import { ToolCall } from '@/lib/models/types';

class Researcher {
  async research(
    session: SessionManager,
    input: ResearcherInput,
  ): Promise<ResearcherOutput> {
    const filters = input.config.searchFilters || defaultFilters;
    const { sources, mode } = input.config;
    const topic = linkedPages(input.followUp).length
      ? input.followUp
      : input.classification.standaloneFollowUp || input.followUp;
    if (
      sources.length &&
      (mode === 'quality' ||
        filters.domains.length ||
        filters.period !== 'any' ||
        sources.includes('news') ||
        /https?:\/\//i.test(input.followUp))
    ) {
      const block: ResearchBlock = {
        id: crypto.randomUUID(),
        type: 'research',
        data: { subSteps: [], settings: { mode, filters } },
      };
      session.emitBlock(block);
      const searchOptions: Record<string, SearxngSearchOptions> = {
        academic: { engines: ['arxiv', 'google scholar', 'pubmed'] },
        discussions: { engines: ['reddit'] },
        news: { categories: ['news'] },
      };
      const services: ResearchServices = {
        search: async (q, source) =>
          (
            await searchSearxng(q, {
              ...searchOptions[source],
              ...(filters.period !== 'any' && { time_range: filters.period }),
            })
          ).results,
        read: (url) => Scraper.scrape(url, AbortSignal.timeout(7000)),
        step: (step) => {
          block.data.subSteps.push(step);
          session.updateBlock(block.id, [
            {
              op: 'replace',
              path: '/data/subSteps',
              value: block.data.subSteps,
            },
          ]);
        },
      };
      if (mode === 'quality') {
        const { sources: found, run } = await runDeepResearch(
          topic,
          sources,
          filters,
          {
            ...services,
            decide: researchDecisions(input.config.llm),
            update: (team) => {
              session.updateBlock(block.id, [
                { op: 'add', path: '/data/team', value: team },
              ]);
              input.onProgress?.();
            },
          },
        );
        return { findings: [], searchFindings: found, team: run };
      }
      const result = await investigate(
        topic,
        sources,
        filters,
        false,
        services,
      );
      return { findings: [], searchFindings: result };
    }
    const actionOutput: ActionOutput[] = [];
    let maxIteration =
      input.config.mode === 'speed'
        ? 2
        : input.config.mode === 'balanced'
          ? 6
          : 25;

    const availableTools = ActionRegistry.getAvailableActionTools({
      classification: input.classification,
      fileIds: input.config.fileIds,
      mode: input.config.mode,
      sources: input.config.sources,
    });

    const availableActionsDescription =
      ActionRegistry.getAvailableActionsDescriptions({
        classification: input.classification,
        fileIds: input.config.fileIds,
        mode: input.config.mode,
        sources: input.config.sources,
      });

    const researchBlockId = crypto.randomUUID();

    session.emitBlock({
      id: researchBlockId,
      type: 'research',
      data: {
        subSteps: [],
      },
    });

    const agentMessageHistory: Message[] = [
      {
        role: 'user',
        content: `
          <conversation>
          ${formatChatHistoryAsString(input.chatHistory.slice(-10))}
           User: ${input.followUp} (Standalone question: ${input.classification.standaloneFollowUp})
           </conversation>
        `,
      },
    ];

    for (let i = 0; i < maxIteration; i++) {
      const researcherPrompt = await getResearcherPrompt(
        availableActionsDescription,
        input.config.mode,
        i,
        maxIteration,
        input.config.fileIds,
      );

      const actionStream = input.config.llm.streamText({
        messages: [
          {
            role: 'system',
            content: researcherPrompt,
          },
          ...agentMessageHistory,
        ],
        tools: availableTools,
      });

      const block = session.getBlock(researchBlockId);

      let reasoningEmitted = false;
      let reasoningId = crypto.randomUUID();

      let finalToolCalls: ToolCall[] = [];

      for await (const partialRes of actionStream) {
        if (partialRes.toolCallChunk.length > 0) {
          partialRes.toolCallChunk.forEach((tc) => {
            if (
              tc.name === '__reasoning_preamble' &&
              tc.arguments['plan'] &&
              !reasoningEmitted &&
              block &&
              block.type === 'research'
            ) {
              reasoningEmitted = true;

              block.data.subSteps.push({
                id: reasoningId,
                type: 'reasoning',
                reasoning: tc.arguments['plan'],
              });

              session.updateBlock(researchBlockId, [
                {
                  op: 'replace',
                  path: '/data/subSteps',
                  value: block.data.subSteps,
                },
              ]);
            } else if (
              tc.name === '__reasoning_preamble' &&
              tc.arguments['plan'] &&
              reasoningEmitted &&
              block &&
              block.type === 'research'
            ) {
              const subStepIndex = block.data.subSteps.findIndex(
                (step: any) => step.id === reasoningId,
              );

              if (subStepIndex !== -1) {
                const subStep = block.data.subSteps[
                  subStepIndex
                ] as ReasoningResearchBlock;
                subStep.reasoning = tc.arguments['plan'];
                session.updateBlock(researchBlockId, [
                  {
                    op: 'replace',
                    path: '/data/subSteps',
                    value: block.data.subSteps,
                  },
                ]);
              }
            }

            const existingIndex = finalToolCalls.findIndex(
              (ftc) => ftc.id === tc.id,
            );

            if (existingIndex !== -1) {
              finalToolCalls[existingIndex].arguments = tc.arguments;
            } else {
              finalToolCalls.push(tc);
            }
          });
        }
      }

      if (finalToolCalls.length === 0) {
        break;
      }

      const endAfterBatch = finalToolCalls.some((call) => call.name === 'done');
      finalToolCalls = finalToolCalls.filter(
        (call) =>
          call.name !== 'done' &&
          availableTools.some((tool) => tool.name === call.name),
      );
      if (
        !finalToolCalls.length ||
        (endAfterBatch &&
          finalToolCalls.every((call) => call.name === '__reasoning_preamble'))
      )
        break;

      agentMessageHistory.push({
        role: 'assistant',
        content: '',
        tool_calls: finalToolCalls,
      });

      const actionResults = await ActionRegistry.executeAll(finalToolCalls, {
        llm: input.config.llm,
        embedding: input.config.embedding,
        session: session,
        researchBlockId: researchBlockId,
        fileIds: input.config.fileIds,
        mode: input.config.mode,
      });

      actionOutput.push(...actionResults);

      actionResults.forEach((action, i) => {
        agentMessageHistory.push({
          role: 'tool',
          id: finalToolCalls[i].id,
          name: finalToolCalls[i].name,
          content: JSON.stringify(action),
        });
      });
      if (endAfterBatch) break;
    }

    const searchResults = actionOutput
      .filter((a) => a.type === 'search_results')
      .flatMap((a) => a.results);

    const seenUrls = new Map<string, number>();

    const filteredSearchResults = searchResults
      .map((result, index) => {
        if (result.metadata.url && !seenUrls.has(result.metadata.url)) {
          seenUrls.set(result.metadata.url, index);
          return result;
        } else if (result.metadata.url && seenUrls.has(result.metadata.url)) {
          const existingIndex = seenUrls.get(result.metadata.url)!;

          const existingResult = searchResults[existingIndex];

          existingResult.content += `\n\n${result.content}`;

          return undefined;
        }

        return result;
      })
      .filter((r) => r !== undefined);

    return {
      findings: actionOutput,
      searchFindings: filteredSearchResults,
    };
  }
}

export default Researcher;
