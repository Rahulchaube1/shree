'use client';

import { accountStorage } from '@/lib/account/browser';
import { Message } from '@/components/ChatWindow';
import { Block } from '@/lib/types';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { consumeAnswer } from '../readLines';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  defaultFilters,
  renderCitations,
  relatedResearch,
  type SearchFilters,
} from '../searchNotes';
import { MinimalProvider } from '../models/types';
import { getAutoMediaSearch } from '../config/clientRegistry';
import { applyPatch } from 'rfc6902';
import { Widget } from '@/components/ChatWindow';

export type Section = {
  message: Message;
  widgets: Widget[];
  parsedTextBlocks: string[];
  speechMessage: string;
  thinkingEnded: boolean;
  suggestions?: string[];
};

type ChatContext = {
  messages: Message[];
  sections: Section[];
  chatHistory: [string, string][];
  files: File[];
  fileIds: string[];
  sources: string[];
  chatId: string | undefined;
  optimizationMode: string;
  searchFilters: SearchFilters;
  setSearchFilters: (filters: SearchFilters) => void;
  isMessagesLoaded: boolean;
  loading: boolean;
  notFound: boolean;
  messageAppeared: boolean;
  isReady: boolean;
  hasError: boolean;
  chatModelProvider: ChatModelProvider;
  embeddingModelProvider: EmbeddingModelProvider;
  researchEnded: boolean;
  incognito: boolean;
  activeSpace: { id: string; name: string; instructions: string } | null;
  setIncognito: (incognito: boolean) => void;
  setActiveSpace: (
    space: { id: string; name: string; instructions: string } | null,
  ) => void;
  setResearchEnded: (ended: boolean) => void;
  setOptimizationMode: (mode: string) => void;
  setSources: (sources: string[]) => void;
  setFiles: (files: File[]) => void;
  setFileIds: (fileIds: string[]) => void;
  sendMessage: (
    message: string,
    messageId?: string,
    rewrite?: boolean,
    modelOverride?: ChatModelProvider,
    research?: { mode: 'quality'; filters?: SearchFilters },
  ) => Promise<void>;
  rewrite: (messageId: string, modelOverride?: ChatModelProvider) => void;
  setChatModelProvider: (provider: ChatModelProvider) => void;
  setEmbeddingModelProvider: (provider: EmbeddingModelProvider) => void;
};

export interface File {
  fileName: string;
  fileExtension: string;
  fileId: string;
  previewUrl?: string;
  fileSize?: number;
}

interface ChatModelProvider {
  key: string;
  providerId: string;
}

interface EmbeddingModelProvider {
  key: string;
  providerId: string;
}

const checkConfig = async (
  setChatModelProvider: (provider: ChatModelProvider) => void,
  setEmbeddingModelProvider: (provider: EmbeddingModelProvider) => void,
  setIsConfigReady: (ready: boolean) => void,
  setHasError: (hasError: boolean) => void,
) => {
  try {
    const res = await fetch(`/api/providers`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error(
        `Provider fetching failed with status code ${res.status}`,
      );
    }

    const data = await res.json();
    let chatModelKey = accountStorage.getItem('chatModelKey');
    let chatModelProviderId = accountStorage.getItem('chatModelProviderId');
    let embeddingModelKey = accountStorage.getItem('embeddingModelKey');
    let embeddingModelProviderId = accountStorage.getItem(
      'embeddingModelProviderId',
    );

    const providers: MinimalProvider[] = data.providers;

    if (providers.length === 0) {
      throw new Error(
        'No chat model providers found, please configure them in the settings page.',
      );
    }

    const chatModelProvider =
      providers.find(
        (p) => p.id === chatModelProviderId && p.chatModels.length,
      ) ?? providers.find((p) => p.chatModels.length > 0);

    if (!chatModelProvider) {
      throw new Error(
        'No chat models found, pleae configure them in the settings page.',
      );
    }

    if (
      !chatModelProviderId ||
      !/^(catalog|custom):/.test(chatModelProviderId) ||
      !chatModelKey
    ) {
      chatModelProviderId = chatModelProvider.id;
      chatModelKey = (
        chatModelProvider.chatModels.find((m) => m.key === chatModelKey) ||
        chatModelProvider.chatModels[0]
      ).key;
    }
    const embeddingModelProvider =
      providers.find(
        (p) => p.id === embeddingModelProviderId && p.embeddingModels.length,
      ) ??
      providers.find(
        (p) => p.embeddingModels.length > 0 && p.chatModels.length > 0,
      ) ??
      providers.find((p) => p.embeddingModels.length > 0);

    if (!embeddingModelProvider) {
      throw new Error(
        'No embedding models found, please configure them in the settings page.',
      );
    }

    embeddingModelProviderId = embeddingModelProvider.id;

    const embeddingModel =
      embeddingModelProvider.embeddingModels.find(
        (m) => m.key === embeddingModelKey,
      ) ?? embeddingModelProvider.embeddingModels[0];
    embeddingModelKey = embeddingModel.key;

    accountStorage.setItem('chatModelKey', chatModelKey);
    accountStorage.setItem('chatModelProviderId', chatModelProviderId);
    accountStorage.setItem('embeddingModelKey', embeddingModelKey);
    accountStorage.setItem(
      'embeddingModelProviderId',
      embeddingModelProviderId,
    );

    setChatModelProvider({
      key: chatModelKey,
      providerId: chatModelProviderId,
    });

    setEmbeddingModelProvider({
      key: embeddingModelKey,
      providerId: embeddingModelProviderId,
    });

    setIsConfigReady(true);
  } catch (err: any) {
    console.error('An error occurred while checking the configuration:', err);
    toast.error(err.message);
    setIsConfigReady(false);
    setHasError(true);
  }
};

const loadMessages = async (
  chatId: string,
  setMessages: (messages: Message[]) => void,
  setIsMessagesLoaded: (loaded: boolean) => void,
  chatHistory: React.MutableRefObject<[string, string][]>,
  setSources: (sources: string[]) => void,
  setNotFound: (notFound: boolean) => void,
  setFiles: (files: File[]) => void,
  setFileIds: (fileIds: string[]) => void,
  setSearchFilters: (filters: SearchFilters) => void,
  setOptimizationMode: (mode: string) => void,
) => {
  const res = await fetch(`/api/chats/${chatId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (res.status === 404) {
    setNotFound(true);
    setIsMessagesLoaded(true);
    return;
  }

  const data = await res.json();

  const messages = data.messages as Message[];

  setMessages(messages);

  const history: [string, string][] = [];
  messages.forEach((msg) => {
    history.push(['human', msg.query]);

    const textBlocks = msg.responseBlocks
      .filter(
        (block): block is Block & { type: 'text' } => block.type === 'text',
      )
      .map((block) => block.data)
      .join('\n');

    if (textBlocks) {
      history.push(['assistant', textBlocks]);
    }
  });

  console.debug(new Date(), 'app:messages_loaded');

  if (messages.length > 0) {
    document.title = messages[0].query;
  }

  const files = data.chat.files.map((file: any) => {
    return {
      fileName: file.name,
      fileExtension: file.name.split('.').pop(),
      fileId: file.fileId,
    };
  });

  setFiles(files);
  setFileIds(files.map((file: File) => file.fileId));

  chatHistory.current = history;
  setSources(
    data.chat.composer?.sources ||
      (data.chat.sources?.length ? data.chat.sources : ['writing']),
  );
  setSearchFilters(data.chat.searchFilters || defaultFilters);
  const savedMode = data.chat.composer?.mode || data.chat.optimizationMode;
  if (savedMode) setOptimizationMode(savedMode);
  setIsMessagesLoaded(true);
};

export const chatContext = createContext<ChatContext>({
  chatHistory: [],
  chatId: '',
  fileIds: [],
  files: [],
  sources: [],
  hasError: false,
  isMessagesLoaded: false,
  isReady: false,
  loading: false,
  messageAppeared: false,
  messages: [],
  sections: [],
  notFound: false,
  optimizationMode: '',
  searchFilters: defaultFilters,
  setSearchFilters: () => {},
  chatModelProvider: { key: '', providerId: '' },
  embeddingModelProvider: { key: '', providerId: '' },
  researchEnded: false,
  incognito: false,
  activeSpace: null,
  setIncognito: () => {},
  setActiveSpace: () => {},
  rewrite: () => {},
  sendMessage: async () => {},
  setFileIds: () => {},
  setFiles: () => {},
  setSources: () => {},
  setOptimizationMode: () => {},
  setChatModelProvider: () => {},
  setEmbeddingModelProvider: () => {},
  setResearchEnded: () => {},
});

export const ChatProvider = ({ children }: { children: React.ReactNode }) => {
  const params: { chatId: string } = useParams();

  const searchParams = useSearchParams();
  const pathname = usePathname();
  const initialMessage =
    pathname === '/' || params.chatId ? searchParams.get('q') : null;
  const initialSpaceId = searchParams.get('space');

  const [chatId, setChatId] = useState<string | undefined>(params.chatId);
  const [newChatCreated, setNewChatCreated] = useState(false);

  const [loading, setLoading] = useState(false);
  const [messageAppeared, setMessageAppeared] = useState(false);

  const [researchEnded, setResearchEnded] = useState(false);
  const [incognito, setIncognito] = useState(false);
  const [activeSpace, setActiveSpace] = useState<{
    id: string;
    name: string;
    instructions: string;
  } | null>(null);

  const chatHistory = useRef<[string, string][]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  const [files, setFiles] = useState<File[]>([]);
  const [fileIds, setFileIds] = useState<string[]>([]);

  const [sources, setSources] = useState<string[]>(['web']);
  const [optimizationMode, setOptimizationMode] = useState('speed');
  const [searchFilters, setSearchFilters] =
    useState<SearchFilters>(defaultFilters);

  const [isMessagesLoaded, setIsMessagesLoaded] = useState(false);

  const [notFound, setNotFound] = useState(false);

  const [chatModelProvider, setChatModelProvider] = useState<ChatModelProvider>(
    {
      key: 'free-auto',
      providerId: 'everestq',
    },
  );

  const [embeddingModelProvider, setEmbeddingModelProvider] =
    useState<EmbeddingModelProvider>({
      key: 'sonar-fast-embed',
      providerId: 'everestq',
    });

  const [isConfigReady, setIsConfigReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const messagesRef = useRef<Message[]>([]);

  const sections = useMemo<Section[]>(() => {
    return messages.map((msg) => {
      const textBlocks: string[] = [];
      let speechMessage = '';
      let thinkingEnded = false;
      let suggestions: string[] = [];

      const sourceBlocks = msg.responseBlocks.filter(
        (block): block is Block & { type: 'source' } => block.type === 'source',
      );
      const sources = sourceBlocks.flatMap((block) => block.data);

      const widgetBlocks = msg.responseBlocks
        .filter((b) => b.type === 'widget')
        .map((b) => b.data) as Widget[];

      msg.responseBlocks.forEach((block) => {
        if (block.type === 'text') {
          let processedText = block.data;
          const regex = /\[(\d+)\]/g;

          if (processedText.includes('<think>')) {
            const openThinkTag = processedText.match(/<think>/g)?.length || 0;
            const closeThinkTag =
              processedText.match(/<\/think>/g)?.length || 0;

            if (openThinkTag && !closeThinkTag) {
              processedText += '</think> <a> </a>';
            }
          }

          if (block.data.includes('</think>')) {
            thinkingEnded = true;
          }

          processedText = renderCitations(processedText, sources);
          speechMessage += block.data.replace(regex, '');
          textBlocks.push(processedText);
        } else if (block.type === 'suggestion') {
          suggestions = block.data;
        }
      });

      return {
        message: msg,
        parsedTextBlocks: textBlocks,
        speechMessage,
        thinkingEnded,
        suggestions:
          suggestions.length || msg.status !== 'completed'
            ? suggestions
            : relatedResearch(
                msg.query,
                msg.responseBlocks
                  .flatMap((b) => (b.type === 'text' ? [b.data] : []))
                  .join('\n\n'),
                sources,
              ),
        widgets: widgetBlocks,
      };
    });
  }, [messages]);

  const isReconnectingRef = useRef(false);
  const handledMessageEndRef = useRef<Set<string>>(new Set());

  const checkReconnect = async () => {
    if (isReconnectingRef.current) return;

    setIsReady(true);
    console.debug(new Date(), 'app:ready');

    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1];

      if (lastMsg.status === 'answering') {
        setLoading(true);
        setResearchEnded(false);
        setMessageAppeared(false);

        isReconnectingRef.current = true;

        const handle = getMessageHandler(lastMsg);
        try {
          await consumeAnswer(
            await fetch(`/api/reconnect/${lastMsg.backendId}`, {
              method: 'POST',
            }),
            handle,
          );
        } catch (error) {
          await handle({
            type: 'error',
            data:
              error instanceof Error
                ? error.message
                : 'The connection was interrupted.',
          });
        } finally {
          isReconnectingRef.current = false;
        }
      }
    }
  };

  useEffect(() => {
    checkConfig(
      setChatModelProvider,
      setEmbeddingModelProvider,
      setIsConfigReady,
      setHasError,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (params.chatId && params.chatId !== chatId) {
      setChatId(params.chatId);
      setMessages([]);
      chatHistory.current = [];
      setFiles([]);
      setFileIds([]);
      setIsMessagesLoaded(false);
      setNotFound(false);
      setNewChatCreated(false);
    }
  }, [params.chatId, chatId]);

  useEffect(() => {
    if (
      chatId &&
      !newChatCreated &&
      !isMessagesLoaded &&
      messages.length === 0
    ) {
      loadMessages(
        chatId,
        setMessages,
        setIsMessagesLoaded,
        chatHistory,
        setSources,
        setNotFound,
        setFiles,
        setFileIds,
        setSearchFilters,
        setOptimizationMode,
      );
    } else if (!chatId) {
      setNewChatCreated(true);
      setIsMessagesLoaded(true);
      setChatId(crypto.randomUUID());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, isMessagesLoaded, newChatCreated, messages.length]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    if (isMessagesLoaded && isConfigReady && newChatCreated) {
      setIsReady(true);
      console.debug(new Date(), 'app:ready');
    } else if (isMessagesLoaded && isConfigReady && !newChatCreated) {
      checkReconnect();
    } else {
      setIsReady(false);
    }
  }, [isMessagesLoaded, isConfigReady, newChatCreated]);

  const rewrite = (messageId: string, modelOverride?: ChatModelProvider) => {
    const index = messages.findIndex((msg) => msg.messageId === messageId);

    if (loading || index === -1) return;

    setMessages((prev) => prev.slice(0, index));

    chatHistory.current = messages
      .slice(0, index)
      .filter((m) => m.status === 'completed')
      .flatMap((m) => [
        ['human', m.query] as [string, string],
        [
          'assistant',
          m.responseBlocks
            .flatMap((b) => (b.type === 'text' ? [b.data] : []))
            .join('\n\n'),
        ] as [string, string],
      ]);
    if (modelOverride) {
      setChatModelProvider(modelOverride);
      accountStorage.setItem('chatModelProviderId', modelOverride.providerId);
      accountStorage.setItem('chatModelKey', modelOverride.key);
      accountStorage.setItem('chatModelName', 'Qknow Free');
    }

    const messageToRewrite = messages[index];
    sendMessage(
      messageToRewrite.query,
      messageToRewrite.messageId,
      true,
      modelOverride,
    );
  };

  useEffect(() => {
    if (isReady && initialMessage && isConfigReady) {
      if (!isConfigReady) {
        toast.error('Cannot send message before the configuration is ready');
        return;
      }
      sendMessage(initialMessage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfigReady, isReady, initialMessage]);

  const getMessageHandler = (message: Message) => {
    const messageId = message.messageId;
    const streamedText = new Map<string, string>(
      message.responseBlocks.flatMap((b) =>
        b.type === 'text' ? [[b.id, b.data] as const] : [],
      ),
    );

    return async (data: any) => {
      if (data.type === 'error') {
        setResearchEnded(true);
        setMessageAppeared(true);

        setLoading(false);
        setMessages((prev) =>
          prev.map((msg) =>
            msg.messageId === messageId
              ? { ...msg, status: 'error' as const, error: data.data }
              : msg,
          ),
        );
        return;
      }

      if (data.type === 'researchComplete') {
        setResearchEnded(true);
        if (
          message.responseBlocks.find(
            (b) => b.type === 'source' && b.data.length > 0,
          )
        ) {
          setMessageAppeared(true);
        }
      }

      if (data.type === 'block') {
        if (data.block.type === 'text')
          streamedText.set(data.block.id, data.block.data);
        setMessages((prev) =>
          prev.map((msg) => {
            if (msg.messageId === messageId) {
              const exists = msg.responseBlocks.findIndex(
                (b) => b.id === data.block.id,
              );

              if (exists !== -1) {
                const existingBlocks = [...msg.responseBlocks];
                existingBlocks[exists] = data.block;

                return {
                  ...msg,
                  responseBlocks: existingBlocks,
                };
              }

              return {
                ...msg,
                responseBlocks: [...msg.responseBlocks, data.block],
              };
            }
            return msg;
          }),
        );

        if (
          (data.block.type === 'source' && data.block.data.length > 0) ||
          data.block.type === 'text'
        ) {
          setMessageAppeared(true);
        }
      }

      if (data.type === 'updateBlock') {
        if (streamedText.has(data.blockId))
          for (const op of data.patch)
            if (op.path === '/data' && op.op === 'replace')
              streamedText.set(data.blockId, op.value);
        setMessages((prev) =>
          prev.map((msg) => {
            if (msg.messageId === messageId) {
              const updatedBlocks = msg.responseBlocks.map((block) => {
                if (block.id === data.blockId) {
                  const updatedBlock = { ...block };
                  applyPatch(updatedBlock, data.patch);
                  return updatedBlock;
                }
                return block;
              });
              return { ...msg, responseBlocks: updatedBlocks };
            }
            return msg;
          }),
        );
      }

      if (data.type === 'messageEnd') {
        if (handledMessageEndRef.current.has(messageId)) {
          return;
        }

        handledMessageEndRef.current.add(messageId);

        const currentMsg = messagesRef.current.find(
          (msg) => msg.messageId === messageId,
        );

        const newHistory: [string, string][] = [
          ...chatHistory.current,
          ['human', message.query],
          [
            'assistant',
            [...streamedText.values()].join('\n') ||
              currentMsg?.responseBlocks.find((b) => b.type === 'text')?.data ||
              '',
          ],
        ];

        chatHistory.current = newHistory;

        setMessages((prev) =>
          prev.map((msg) =>
            msg.messageId === messageId
              ? { ...msg, status: 'completed' as const }
              : msg,
          ),
        );

        setLoading(false);
        if (typeof window !== 'undefined' && !incognito) {
          window.dispatchEvent(new Event('chats-updated'));
        }

        const autoMediaSearch = getAutoMediaSearch();

        if (autoMediaSearch) {
          setTimeout(() => {
            document.getElementById(`search-images-${messageId}`)?.click();

            document.getElementById(`search-videos-${messageId}`)?.click();
          }, 200);
        }
      }
    };
  };

  useEffect(() => {
    const loadSpace = async () => {
      try {
        const storedRaw =
          typeof window !== 'undefined'
            ? accountStorage.getItem('qknow_active_space')
            : null;
        if (initialSpaceId) {
          const res = await fetch('/api/spaces');
          if (res.ok) {
            const data = await res.json();
            const found = (data.spaces || []).find(
              (s: any) => s.id === initialSpaceId,
            );
            if (found) {
              setActiveSpace({
                id: found.id,
                name: found.name,
                instructions: found.instructions || '',
              });
              return;
            }
          }
        }
        if (storedRaw) {
          const parsed = JSON.parse(storedRaw);
          if (parsed?.id && parsed?.name) {
            setActiveSpace(parsed);
          }
        }
      } catch {
        // ignore space load errors
      }
    };
    loadSpace();
  }, [initialSpaceId]);

  const sendMessage: ChatContext['sendMessage'] = async (
    message,
    messageId,
    rewrite = false,
    modelOverride,
    research,
  ) => {
    if (loading || !message) return;
    const conversationId = chatId || crypto.randomUUID();
    if (!chatId) {
      setNewChatCreated(true);
      setIsMessagesLoaded(true);
      setChatId(conversationId);
    }

    if (rewrite && messageId) handledMessageEndRef.current.delete(messageId);
    setLoading(true);
    setResearchEnded(false);
    setMessageAppeared(false);

    if (messages.length <= 1 && !incognito) {
      window.history.replaceState(null, '', `/c/${conversationId}`);
    }

    messageId = messageId ?? crypto.randomUUID();
    const backendId = crypto.randomUUID();

    const newMessage: Message = {
      messageId,
      chatId: conversationId,
      backendId,
      query: message,
      responseBlocks: [],
      status: 'answering',
      createdAt: new Date(),
    };

    setMessages((prevMessages) => [...prevMessages, newMessage]);

    // Map extended Qknow Focus sources & Council mode
    const instructionParts: string[] = [];
    const baseInstr = accountStorage.getItem('systemInstructions');
    if (baseInstr) instructionParts.push(baseInstr);
    if (activeSpace?.instructions) {
      instructionParts.push(
        `[Space: ${activeSpace.name}] ${activeSpace.instructions}`,
      );
    }

    const effectiveSources = new Set<string>();
    let selectedSources = sources.length ? sources : ['writing'];
    if (research && selectedSources.every((s) => s === 'writing'))
      selectedSources = ['web'];
    const isWritingOnly =
      selectedSources.length === 1 && selectedSources[0] === 'writing';

    if (!isWritingOnly) {
      for (const s of selectedSources) {
        if (
          s === 'web' ||
          s === 'academic' ||
          s === 'discussions' ||
          s === 'news'
        ) {
          effectiveSources.add(s);
        } else if (s === 'finance') {
          effectiveSources.add('web');
          instructionParts.push(
            'Prioritize financial filings, SEC disclosures, valuation metrics, and market fundamentals.',
          );
        } else if (s === 'patents') {
          effectiveSources.add('web');
          effectiveSources.add('academic');
          instructionParts.push(
            'Prioritize patent prior art, USPTO/Google Patents technical claims, and IP literature.',
          );
        }
      }
    }

    if (research && !effectiveSources.size) effectiveSources.add('web');
    const mode = research?.mode || optimizationMode;
    const isCouncil = mode === 'council';
    if (isCouncil) {
      instructionParts.push(
        'MODEL_COUNCIL_MODE: Synthesize multi-perspective consensus, explicitly call out nuances or contrarian viewpoints, and prioritize high-credibility primary sources.',
      );
    }

    const effectiveOptimizationMode = isCouncil ? 'balanced' : mode;
    const requestedModel =
      modelOverride ||
      (!isConfigReady &&
      accountStorage.getItem('chatModelProviderId') &&
      accountStorage.getItem('chatModelKey')
        ? {
            providerId: accountStorage.getItem('chatModelProviderId')!,
            key: accountStorage.getItem('chatModelKey')!,
          }
        : chatModelProvider);
    const effectiveModelKey =
      isCouncil &&
      requestedModel.providerId === 'everestq' &&
      requestedModel.key.startsWith('sonar-')
        ? 'sonar-council'
        : requestedModel.key;

    const handle = getMessageHandler(newMessage);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: message,
          message: {
            messageId: messageId,
            chatId: conversationId,
            content: message,
          },
          chatId: conversationId,
          files: fileIds,
          sources: Array.from(effectiveSources),
          composer: {
            mode,
            sources: selectedSources,
          },
          optimizationMode: effectiveOptimizationMode,
          searchFilters: isWritingOnly
            ? defaultFilters
            : research?.filters || searchFilters,
          incognito,
          history: chatHistory.current,
          chatModel: {
            key: effectiveModelKey,
            providerId: requestedModel.providerId,
          },
          embeddingModel: {
            key: embeddingModelProvider.key,
            providerId: embeddingModelProvider.providerId,
          },
          systemInstructions: instructionParts.join('\n\n') || null,
        }),
      });

      await consumeAnswer(res, handle);
    } catch (error) {
      await handle({
        type: 'error',
        data:
          error instanceof Error
            ? error.message
            : 'The connection was interrupted. Please retry.',
      });
    }
  };

  return (
    <chatContext.Provider
      value={{
        messages,
        sections,
        chatHistory: chatHistory.current,
        files,
        fileIds,
        sources,
        chatId,
        hasError,
        isMessagesLoaded,
        isReady,
        loading,
        messageAppeared,
        notFound,
        optimizationMode,
        searchFilters,
        setSearchFilters,
        incognito,
        activeSpace,
        setIncognito,
        setActiveSpace,
        setFileIds,
        setFiles,
        setSources,
        setOptimizationMode,
        rewrite,
        sendMessage,
        setChatModelProvider,
        chatModelProvider,
        embeddingModelProvider,
        setEmbeddingModelProvider,
        researchEnded,
        setResearchEnded,
      }}
    >
      {children}
    </chatContext.Provider>
  );
};

export const useChat = () => {
  const ctx = useContext(chatContext);
  return ctx;
};
