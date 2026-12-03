import { ModelResponseError } from '@/lib/qknowAi';
import {
  defaultFilters,
  periods,
  publicDomain,
  type SearchFilters,
} from '@/lib/searchNotes';
import { after } from 'next/server';
import { z } from 'zod';
import ModelRegistry from '@/lib/models/registry';
import { ModelWithProvider } from '@/lib/models/types';
import SearchAgent from '@/lib/agents/search';
import SessionManager from '@/lib/session';
import { ChatTurnMessage } from '@/lib/types';
import { SearchSources } from '@/lib/agents/search/types';
import { workspaceStore } from '@/lib/account/service';
import UploadManager from '@/lib/uploads/manager';
import { maxDocuments } from '@/lib/uploads/formats';
import { isTicker } from '@/lib/finance/market';

export const runtime = 'nodejs';
export const maxDuration = 240;
export const dynamic = 'force-dynamic';

const messageSchema = z.object({
  messageId: z.string().regex(/^[\w-]{1,80}$/),
  chatId: z.string().regex(/^[\w-]{1,80}$/),
  content: z.string().min(1).max(24000),
});

const chatModelSchema: z.ZodType<ModelWithProvider> = z.object({
  providerId: z.string({ message: 'Chat model provider id must be provided' }),
  key: z.string({ message: 'Chat model key must be provided' }),
});

const embeddingModelSchema: z.ZodType<ModelWithProvider> = z.object({
  providerId: z.string({
    message: 'Embedding model provider id must be provided',
  }),
  key: z.string({ message: 'Embedding model key must be provided' }),
});

const bodySchema = z.object({
  message: messageSchema,
  optimizationMode: z.enum(['speed', 'balanced', 'quality'], {
    message: 'Optimization mode must be one of: speed, balanced, quality',
  }),
  sources: z.array(z.string()).optional().default([]),
  composer: z
    .object({
      mode: z.enum(['speed', 'balanced', 'quality', 'council']),
      sources: z
        .array(
          z.enum([
            'web',
            'news',
            'academic',
            'discussions',
            'finance',
            'patents',
            'writing',
          ]),
        )
        .min(1)
        .max(7),
    })
    .optional(),
  history: z
    .array(z.tuple([z.string(), z.string()]))
    .optional()
    .default([]),
  files: z
    .array(z.string().regex(/^[\w-]{1,80}$/))
    .max(maxDocuments)
    .optional()
    .default([]),
  searchFilters: z
    .object({
      period: z.enum(periods),
      domains: z
        .array(
          z
            .string()
            .max(253)
            .transform((value) => publicDomain(value))
            .pipe(z.string()),
        )
        .max(3),
    })
    .optional(),
  financeSymbol: z.string().refine(isTicker).optional(),
  chatModel: chatModelSchema,
  embeddingModel: embeddingModelSchema,
  systemInstructions: z.string().nullable().optional().default(''),
  incognito: z.boolean().optional().default(false),
});

type Body = z.infer<typeof bodySchema>;

const safeValidateBody = (data: unknown) => {
  const result = bodySchema.safeParse(data);

  if (!result.success) {
    return {
      success: false,
      error: result.error.issues.map((e: any) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    };
  }

  return {
    success: true,
    data: result.data,
  };
};

const ensureChatExists = async (input: {
  id: string;
  sources: SearchSources[];
  query: string;
  fileIds: string[];
  searchFilters: SearchFilters;
  mode: Body['optimizationMode'];
  composer?: Body['composer'];
}) => {
  const store = await workspaceStore();
  const files = await Promise.all(
    input.fileIds.map(async (id) => {
      const f = await UploadManager.getFile(id);
      if (!f) throw new Error('Attachment not found.');
      return { fileId: id, name: f.name };
    }),
  );
  const existing = await store.get('chats', input.id);
  if (existing) {
    const fields = {
      files,
      sources: input.sources,
      searchFilters: input.searchFilters,
      optimizationMode: input.mode,
      ...(input.composer && { composer: input.composer }),
    };
    if (
      Object.entries(fields).some(
        ([k, v]) => JSON.stringify(existing[k]) !== JSON.stringify(v),
      )
    )
      await store.patch('chats', input.id, fields);
    return;
  }
  await store.create('chats', input.id, {
    id: input.id,
    createdAt: new Date().toISOString(),
    sources: input.sources,
    searchFilters: input.searchFilters,
    optimizationMode: input.mode,
    ...(input.composer && { composer: input.composer }),
    title: input.query,
    files,
  });
};

export const POST = async (req: Request) => {
  try {
    const reqBody = (await req.json()) as Body;

    const parseBody = safeValidateBody(reqBody);

    if (!parseBody.success) {
      return Response.json(
        { message: 'Invalid request body', error: parseBody.error },
        { status: 400 },
      );
    }

    const body = parseBody.data as Body;
    const { message } = body;

    if (message.content === '') {
      return Response.json(
        {
          message: 'Please provide a message to process',
        },
        { status: 400 },
      );
    }

    const registry = await ModelRegistry.load();

    const [llm, embedding] = await Promise.all([
      registry.loadChatModel(
        body.chatModel.providerId || 'everestq',
        body.chatModel.key || 'free-auto',
      ),
      registry.loadEmbeddingModel(
        body.embeddingModel.providerId || 'everestq',
        body.embeddingModel.key || 'sonar-fast-embed',
      ),
    ]);

    const history: ChatTurnMessage[] = body.history.map((msg) => {
      if (msg[0] === 'human') {
        return {
          role: 'user',
          content: msg[1],
        };
      } else {
        return {
          role: 'assistant',
          content: msg[1],
        };
      }
    });

    const store = await workspaceStore();
    const agent = new SearchAgent();
    const session = SessionManager.createSession();

    const responseStream = new TransformStream();
    const writer = responseStream.writable.getWriter();
    const encoder = new TextEncoder();

    const disconnect = session.subscribe((event: string, data: any) => {
      if (event === 'data') {
        if (data.type === 'block') {
          void writer
            .write(
              encoder.encode(
                JSON.stringify({
                  type: 'block',
                  block: data.block,
                }) + '\n',
              ),
            )
            .catch(() => {});
        } else if (data.type === 'updateBlock') {
          void writer
            .write(
              encoder.encode(
                JSON.stringify({
                  type: 'updateBlock',
                  blockId: data.blockId,
                  patch: data.patch,
                }) + '\n',
              ),
            )
            .catch(() => {});
        } else if (data.type === 'researchComplete') {
          void writer
            .write(
              encoder.encode(
                JSON.stringify({
                  type: 'researchComplete',
                }) + '\n',
              ),
            )
            .catch(() => {});
        }
      } else if (event === 'end') {
        void writer
          .write(
            encoder.encode(
              JSON.stringify({
                type: 'messageEnd',
              }) + '\n',
            ),
          )
          .catch(() => {});
        void writer.close().catch(() => {});
        session.removeAllListeners();
      } else if (event === 'error') {
        void writer
          .write(
            encoder.encode(
              JSON.stringify({
                type: 'error',
                data: data.data,
              }) + '\n',
            ),
          )
          .catch(() => {});
        void writer.close().catch(() => {});
        session.removeAllListeners();
      }
    });

    if (!body.incognito) {
      await ensureChatExists({
        id: body.message.chatId,
        sources: body.sources as SearchSources[],
        fileIds: body.files,
        query: body.message.content,
        searchFilters: body.searchFilters || defaultFilters,
        mode: body.optimizationMode,
        composer: body.composer,
      });
    }

    const generation = agent
      .searchAsync(session, {
        chatHistory: history,
        followUp: message.content,
        chatId: body.message.chatId,
        messageId: body.message.messageId,
        config: {
          llm,
          embedding: embedding,
          sources: body.sources as SearchSources[],
          financeSymbol: body.financeSymbol,
          searchFilters: body.searchFilters,
          mode: body.optimizationMode,
          fileIds: body.files,
          systemInstructions: body.systemInstructions || 'None',
          incognito: body.incognito,
        },
      })
      .catch(async (reason: unknown) => {
        if (!body.incognito)
          await store
            .patch('messages', message.chatId + ':' + message.messageId, {
              status: 'error',
            })
            .catch(() => {});
        session.emit('error', {
          data:
            reason instanceof ModelResponseError
              ? reason.message
              : 'Qknow could not complete this answer. Please try again.',
        });
      });

    after(() => generation);
    req.signal.addEventListener('abort', () => {
      disconnect();
      void writer.close().catch(() => {});
    });

    return new Response(responseStream.readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        Connection: 'keep-alive',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (err) {
    if (err instanceof ModelResponseError)
      return Response.json({ message: err.message }, { status: 400 });
    console.error(
      'An error occurred while processing chat request:',
      err instanceof Error ? err.name : 'request failed',
    );
    return Response.json(
      { message: 'An error occurred while processing chat request' },
      { status: 500 },
    );
  }
};
