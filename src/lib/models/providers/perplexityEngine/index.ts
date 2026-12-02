import { freeAutoEndpoint } from '../../catalog';
import { UIConfigField } from '@/lib/config/types';
import { Model, ModelList, ProviderMetadata } from '../../types';
import BaseModelProvider from '../../base/provider';
import BaseLLM from '../../base/llm';
import BaseEmbedding from '../../base/embedding';
import PerplexityLLM from './perplexityLLM';
import PerplexityEmbedding from './perplexityEmbedding';

interface PerplexityEngineConfig {}

const defaultChatModels: Model[] = [
  { name: 'Qknow Free', key: 'free-auto' },
  {
    name: 'Qknow Sonar Pro',
    key: 'sonar-pro',
  },
  {
    name: 'Qknow Council (Multi-Lens)',
    key: 'sonar-council',
  },
  {
    name: 'Qknow Reasoning Pro',
    key: 'sonar-reasoning',
  },
  {
    name: 'Qknow Sonar Fast',
    key: 'sonar-fast',
  },
];

const defaultEmbeddingModels: Model[] = [
  {
    name: 'Qknow Fast Embed',
    key: 'sonar-fast-embed',
  },
];

const providerConfigFields: UIConfigField[] = [];

class PerplexityEngineProvider extends BaseModelProvider<PerplexityEngineConfig> {
  constructor(id: string, name: string, config: PerplexityEngineConfig) {
    super(id, name, config);
  }

  async getDefaultModels(): Promise<ModelList> {
    return {
      chat: [...defaultChatModels],
      embedding: [...defaultEmbeddingModels],
    };
  }

  async getModelList(): Promise<ModelList> {
    return this.getDefaultModels();
  }

  async loadChatModel(key: string): Promise<BaseLLM<any>> {
    if (!key || key === 'free-auto')
      return new PerplexityLLM({
        model: 'free-auto',
        endpoint: await freeAutoEndpoint(),
      });
    return new PerplexityLLM({ model: key });
  }

  async loadEmbeddingModel(key: string): Promise<BaseEmbedding<any>> {
    return new PerplexityEmbedding({ model: key || 'sonar-fast-embed' });
  }

  static parseAndValidate(): PerplexityEngineConfig {
    return {};
  }

  static getProviderConfigFields(): UIConfigField[] {
    return providerConfigFields;
  }

  static getProviderMetadata(): ProviderMetadata {
    return {
      key: 'perplexity',
      name: 'Qknow Sonar (Built-in)',
    };
  }
}

export default PerplexityEngineProvider;
