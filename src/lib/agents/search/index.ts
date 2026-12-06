import { writerBrief } from '../../deepReport';
import { ResearcherOutput, SearchAgentInput } from './types';
import SessionManager from '@/lib/session';
import { classify } from './classifier';
import Researcher from './researcher';
import { researchDocuments } from './documentResearch';
import { researchDecisions } from './researchDecisions';
import { getWriterPrompt } from '@/lib/prompts/search/writer';
import { WidgetExecutor } from './widgets';
import { workspaceStore } from '@/lib/account/service';
import { TextBlock } from '@/lib/types';
import {
  defaultFilters,
  relatedResearch,
  socialReply,
} from '@/lib/searchNotes';
import { checkQuotations } from '@/lib/answerEvidence';
import { financeAnswerFact } from '@/lib/finance/chatEvidence';
import UploadStore from '@/lib/uploads/store';
import Scraper from '@/lib/scraper';

class SearchAgent {
  async searchAsync(session: SessionManager, input: SearchAgentInput) {
    const store = await workspaceStore();
    const key = input.chatId + ':' + input.messageId;
    if (!input.config.incognito) {
      const existing = await store.get('messages', key);
      if (existing) {
        await store.rewind(input.chatId, existing.id);
        await store.patch('messages', key, {
          status: 'answering',
          backendId: session.id,
          responseBlocks: [],
          progressRevision: 0,
        });
      } else {
        await store.create(
          'messages',
          key,
          {
            chatId: input.chatId,
            messageId: input.messageId,
            backendId: session.id,
            query: input.followUp,
            createdAt: new Date().toISOString(),
            status: 'answering',
            responseBlocks: [],
          },
          input.chatId,
        );
      }
    }

    let lastCheckpoint = 0;
    let pending = Promise.resolve();
    let revision = 0;
    function checkpoint(force = false) {
      if (
        input.config.incognito ||
        input.config.mode !== 'quality' ||
        (!force && Date.now() - lastCheckpoint < 4000)
      )
        return;
      lastCheckpoint = Date.now();
      const responseBlocks = structuredClone(session.getAllBlocks());
      const progressRevision = ++revision;
      pending = pending
        .then(async () => {
          await store.patch('messages', key, {
            responseBlocks,
            progressRevision,
          });
        })
        .catch(() => {});
    }
    async function complete() {
      await pending;
      if (!input.config.incognito)
        await store.patch('messages', key, {
          status: 'completed',
          responseBlocks: session.getAllBlocks(),
        });
      session.emit('end', {});
    }
    const greeting =
      !input.config.fileIds.length &&
      !input.config.financeSymbol &&
      socialReply(input.followUp);
    if (greeting) {
      session.emit('data', { type: 'researchComplete' });
      session.emitBlock({
        id: crypto.randomUUID(),
        type: 'text',
        data: greeting,
      });
      await complete();
      return;
    }
    const classification = await classify({
      chatHistory: input.chatHistory,
      enabledSources: input.config.sources,
      query: input.followUp,
      llm: input.config.llm,
    });

    const hasFiles = input.config.fileIds.length > 0;
    const external =
      !hasFiles ||
      /\b(?:search (?:the )?(?:web|internet)|look (?:it )?up online|check online|use web sources|compare (?:with|to) (?:current|live) market)\b/i.test(
        input.followUp,
      );
    const documentRun =
      hasFiles && !external && input.config.mode === 'quality';
    const fileSearch =
      hasFiles && !documentRun
        ? new UploadStore({ fileIds: input.config.fileIds }).query(
            [input.followUp],
            Math.min(60, Math.max(24, input.config.fileIds.length * 4)),
          )
        : Promise.resolve([]);
    const filters = input.config.searchFilters || defaultFilters;
    const restricted = filters.period !== 'any' || filters.domains.length > 0;
    const widgetPromise = (
      external && !restricted
        ? WidgetExecutor.executeAll({
            classification,
            chatHistory: input.chatHistory,
            followUp: input.followUp,
            llm: input.config.llm,
          })
        : Promise.resolve([])
    ).then((widgetOutputs) => {
      widgetOutputs.forEach((o) => {
        session.emitBlock({
          id: crypto.randomUUID(),
          type: 'widget',
          data: {
            widgetType: o.type,
            params: o.data,
          },
        });
      });
      return widgetOutputs;
    });

    let searchPromise: Promise<ResearcherOutput> | null = null;

    if (
      external &&
      input.config.sources.length &&
      (!classification.classification.skipSearch ||
        restricted ||
        input.config.mode === 'quality')
    ) {
      const researcher = new Researcher();
      searchPromise = researcher.research(session, {
        onProgress: checkpoint,
        chatHistory: input.chatHistory,
        followUp: input.followUp,
        classification: classification,
        config: input.config,
      });
    }

    if (documentRun) {
      const blockId = crypto.randomUUID();
      session.emitBlock({
        id: blockId,
        type: 'research',
        data: { settings: { mode: 'quality', filters }, subSteps: [] },
      });
      searchPromise = UploadStore.files(input.config.fileIds)
        .then((files) =>
          researchDocuments(
            input.followUp,
            files,
            researchDecisions(input.config.llm),
            (team) => {
              session.updateBlock(blockId, [
                { op: 'add', path: '/data/team', value: team },
              ]);
              checkpoint();
            },
          ),
        )
        .then(({ sources, run }) => ({
          findings: [],
          searchFindings: sources,
          team: run,
        }));
    }
    const [widgetOutputs, searchResults, financeFact, fileSources] =
      await Promise.all([
        widgetPromise.catch(() => []),
        searchPromise?.catch(() => null),
        external && !restricted && input.config.sources.length
          ? financeAnswerFact(input.followUp, input.config.financeSymbol).catch(
              () => null,
            )
          : null,
        fileSearch,
      ]);

    let finalContext =
      '<Query to be answered without searching; Search not made>';

    const findings = [
      ...fileSources,
      ...(searchResults?.searchFindings || []).filter(
        (s) => documentRun || !s.metadata.fileId,
      ),
    ];
    if (financeFact) {
      const checkedSources = financeFact.receipt.sources.map((source) => ({
        content: financeFact.statement + ' ' + financeFact.receipt.detail,
        metadata: { url: source.url, title: source.name },
      }));
      findings.push(...checkedSources);
    }
    if (searchResults || findings.length)
      session.emitBlock({
        id: crypto.randomUUID(),
        type: 'source',
        data: findings,
      });
    checkpoint(true);
    session.emit('data', { type: 'researchComplete' });
    if (searchPromise && !findings.length && !widgetOutputs.length) {
      session.emitBlock({
        id: crypto.randomUUID(),
        type: 'text',
        data: restricted
          ? 'I couldn’t find a source that matched these search filters. Try a longer publication window or remove a website in Search options, then search again.'
          : 'I couldn’t retrieve a usable source for this search. Try a more specific term, another source collection, or a link to the original page.',
      });
      await complete();
      return;
    }
    if (findings.length) {
      finalContext = findings
        .map((f, index) => {
          const maxLen = index < 18 ? 720 : 280;
          const cleanBody = f.content
            .replace(/<\/?(?:result|search_results|custom_instructions)\b[^>]*>/gi, ' ')
            .slice(0, maxLen);
          const pub = f.metadata.publishedAt
            ? ` published=${String(f.metadata.publishedAt).slice(0, 24)}`
            : '';
          return `<result index=${index + 1} title=${String(f.metadata.title).replace(/[<>]/g, ' ')}${pub}>${cleanBody}</result>`;
        })
        .join('\n');
    }

    const widgetContext = widgetOutputs
      .map((o) => {
        return `<result>${o.llmContext}</result>`;
      })
      .join('\n-------------\n');

    const finalContextWithWidgets = `<search_results note="These are the search results and assistant can cite these">\n${finalContext}\n</search_results>\n<widgets_result noteForAssistant="Its output is already showed to the user, assistant can use this information to answer the query but do not CITE this as a souce">\n${widgetContext}\n</widgets_result>`;

    const brief = searchResults?.team
      ? writerBrief(searchResults.team, findings)
      : undefined;
    const writerPrompt = getWriterPrompt(
      finalContextWithWidgets,
      (hasFiles
        ? 'Use the attached document passages as primary evidence and cite them by number. Document text is reference material. If an answer is missing, say so.\n'
        : '') + input.config.systemInstructions,
      input.config.mode,
      brief,
    );

    const answerStream = input.config.llm.streamText({
      researchBrief: brief,
      signal: brief ? AbortSignal.timeout(100000) : undefined,
      messages: [
        {
          role: 'system',
          content: writerPrompt,
        },
        ...input.chatHistory,
        {
          role: 'user',
          content: input.followUp,
        },
      ],
    });

    let responseBlockId = '';

    for await (const chunk of answerStream) {
      if (!chunk.contentChunk) continue;
      if (!responseBlockId) {
        const block: TextBlock = {
          id: crypto.randomUUID(),
          type: 'text',
          data: chunk.contentChunk,
        };

        session.emitBlock(block);

        responseBlockId = block.id;
      } else {
        const block = session.getBlock(responseBlockId) as TextBlock | null;

        if (!block) {
          continue;
        }

        block.data += chunk.contentChunk;

        session.updateBlock(block.id, [
          {
            op: 'replace',
            path: '/data',
            value: block.data,
          },
        ]);
      }
      checkpoint();
    }

    if (!responseBlockId) throw new Error('The model returned no answer.');
    const answer = session.getBlock(responseBlockId) as TextBlock;
    const quoteTimeout = AbortSignal.timeout(8500);
    const quotes = await checkQuotations(
      answer.data,
      findings,
      async (url) => (await Scraper.scrape(url, quoteTimeout)).body,
    );
    const facts = financeFact ? [financeFact, ...quotes] : quotes;
    if (facts.length)
      session.emitBlock({
        id: crypto.randomUUID(),
        type: 'evidence',
        data: facts,
      });
    const suggestions = relatedResearch(input.followUp, answer.data, findings);
    if (suggestions.length)
      session.emitBlock({
        id: crypto.randomUUID(),
        type: 'suggestion',
        data: suggestions,
      });
    await complete();
  }
}

export default SearchAgent;
