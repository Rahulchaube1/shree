import { ResearcherOutput, SearchAgentInput } from './types';
import SessionManager from '@/lib/session';
import { classify } from './classifier';
import Researcher from './researcher';
import { getWriterPrompt } from '@/lib/prompts/search/writer';
import { WidgetExecutor } from './widgets';
import { workspaceStore } from '@/lib/account/service';
import { TextBlock } from '@/lib/types';
import { checkQuotations } from '@/lib/answerEvidence';
import { financeAnswerFact } from '@/lib/finance/chatEvidence';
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

    const classification = await classify({
      chatHistory: input.chatHistory,
      enabledSources: input.config.sources,
      query: input.followUp,
      llm: input.config.llm,
    });

    const widgetPromise = WidgetExecutor.executeAll({
      classification,
      chatHistory: input.chatHistory,
      followUp: input.followUp,
      llm: input.config.llm,
    }).then((widgetOutputs) => {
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

    if (!classification.classification.skipSearch) {
      const researcher = new Researcher();
      searchPromise = researcher.research(session, {
        chatHistory: input.chatHistory,
        followUp: input.followUp,
        classification: classification,
        config: input.config,
      });
    }

    const [widgetOutputs, searchResults, financeFact] = await Promise.all([
      widgetPromise.catch(() => []),
      searchPromise?.catch(() => null),
      financeAnswerFact(input.followUp, input.config.financeSymbol).catch(
        () => null,
      ),
    ]);

    let finalContext =
      '<Query to be answered without searching; Search not made>';

    const findings = [...(searchResults?.searchFindings || [])];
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
    session.emit('data', { type: 'researchComplete' });
    if (findings.length) {
      finalContext = findings
        .map(
          (f, index) =>
            `<result index=${index + 1} title=${f.metadata.title}>${f.content}</result>`,
        )
        .join('\n');
    }

    const widgetContext = widgetOutputs
      .map((o) => {
        return `<result>${o.llmContext}</result>`;
      })
      .join('\n-------------\n');

    const finalContextWithWidgets = `<search_results note="These are the search results and assistant can cite these">\n${finalContext}\n</search_results>\n<widgets_result noteForAssistant="Its output is already showed to the user, assistant can use this information to answer the query but do not CITE this as a souce">\n${widgetContext}\n</widgets_result>`;

    const writerPrompt = getWriterPrompt(
      finalContextWithWidgets,
      input.config.systemInstructions,
      input.config.mode,
    );

    const answerStream = input.config.llm.streamText({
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
    if (!input.config.incognito)
      await store.patch('messages', key, {
        status: 'completed',
        responseBlocks: session.getAllBlocks(),
      });
    session.emit('end', {});
  }
}

export default SearchAgent;
