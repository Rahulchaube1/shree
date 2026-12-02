import { ModelProviderUISection } from '@/lib/config/types';
import { ProviderConstructor } from '../base/provider';
import OpenAIProvider from './openai';
import GeminiProvider from './gemini';
import GroqProvider from './groq';
import AnthropicProvider from './anthropic';
import PerplexityEngineProvider from './perplexityEngine';

import OllamaProvider from './ollama';
import LMStudioProvider from './lmstudio';
import LemonadeProvider from './lemonade';

// An operator can make a reachable, dedicated model service available to the workspace.
export const localEndpoints: Record<string, string | undefined> = {
  ollama: process.env.OLLAMA_BASE_URL,
  lmstudio: process.env.LM_STUDIO_BASE_URL,
  lemonade: process.env.LEMONADE_BASE_URL,
};

export const providers: Record<string, ProviderConstructor<any>> = {
  perplexity: PerplexityEngineProvider,
  openai: OpenAIProvider,
  gemini: GeminiProvider,
  groq: GroqProvider,
  anthropic: AnthropicProvider,
  ...(localEndpoints.ollama ? { ollama: OllamaProvider } : {}),
  ...(localEndpoints.lmstudio ? { lmstudio: LMStudioProvider } : {}),
  ...(localEndpoints.lemonade ? { lemonade: LemonadeProvider } : {}),
};

export const getModelProvidersUIConfigSection =
  (): ModelProviderUISection[] => {
    return Object.entries(providers).map(([k, p]) => {
      const configFields = p.getProviderConfigFields();
      const metadata = p.getProviderMetadata();

      return {
        fields: configFields,
        key: k,
        name: metadata.name,
      };
    });
  };
