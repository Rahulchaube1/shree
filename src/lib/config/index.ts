import { workspaceStore } from '@/lib/account/service';
import { Config, ConfigModelProvider, UIConfigSections } from './types';
import {
  localEndpoints,
  getModelProvidersUIConfigSection,
  providers,
} from '../models/providers';

const builtin: ConfigModelProvider = {
  id: 'everestq',
  type: 'perplexity',
  name: 'EverestQ Qknow',
  config: {},
  chatModels: [],
  embeddingModels: [],
  hash: '',
};
const builtinSearch = process.env.SEARXNG_API_URL || '';
const masked = '••••••••';
export function visibleProvider(p: ConfigModelProvider) {
  return {
    ...p,
    config: Object.fromEntries(
      Object.entries(p.config).map(([k, v]) => [
        k,
        k === 'apiKey' && v ? masked : v,
      ]),
    ),
  };
}
export class ConfigManager {
  private constructor(
    private store: Awaited<ReturnType<typeof workspaceStore>>,
    public currentConfig: Config,
  ) {
    this.uiConfigSections.modelProviders =
      getModelProvidersUIConfigSection().filter((p) => p.key !== 'perplexity');
  }
  static async load() {
    const store = await workspaceStore();
    const [custom, search] = await Promise.all([
      store.list<ConfigModelProvider>('providers'),
      store.get('settings', 'search'),
    ]);
    return new ConfigManager(store, {
      version: 1,
      setupComplete: true,
      preferences: {},
      personalization: {},
      modelProviders: [builtin, ...custom],
      search: { searxngURL: search?.searxngURL || '' },
    });
  }
  uiConfigSections: UIConfigSections = {
    preferences: [
      {
        name: 'Theme',
        key: 'theme',
        type: 'select',
        options: [
          {
            name: 'Light',
            value: 'light',
          },
          {
            name: 'Dark',
            value: 'dark',
          },
        ],
        required: false,
        description: 'Choose between light and dark layouts for the app.',
        default: 'dark',
        scope: 'client',
      },
      {
        name: 'Measurement Unit',
        key: 'measureUnit',
        type: 'select',
        options: [
          {
            name: 'Imperial',
            value: 'Imperial',
          },
          {
            name: 'Metric',
            value: 'Metric',
          },
        ],
        required: false,
        description: 'Choose between Metric  and Imperial measurement unit.',
        default: 'Metric',
        scope: 'client',
      },
      {
        name: 'Auto video & image search',
        key: 'autoMediaSearch',
        type: 'switch',
        required: false,
        description: 'Automatically search for relevant images and videos.',
        default: true,
        scope: 'client',
      },
      {
        name: 'Show weather widget',
        key: 'showWeatherWidget',
        type: 'switch',
        required: false,
        description: 'Display the weather card on the home screen.',
        default: true,
        scope: 'client',
      },
      {
        name: 'Show news widget',
        key: 'showNewsWidget',
        type: 'switch',
        required: false,
        description: 'Display the recent news card on the home screen.',
        default: true,
        scope: 'client',
      },
    ],
    personalization: [
      {
        name: 'System Instructions',
        key: 'systemInstructions',
        type: 'textarea',
        required: false,
        description: 'Add custom behavior or tone for the model.',
        placeholder:
          'e.g., "Respond in a friendly and concise tone" or "Use British English and format answers as bullet points."',
        scope: 'client',
      },
    ],
    modelProviders: [],
    search: [
      {
        name: 'SearXNG URL',
        key: 'searxngURL',
        type: 'string',
        required: false,
        description: 'The URL of your SearXNG instance',
        placeholder: 'https://search.example.org',
        default: '',
        scope: 'server',
        env: 'SEARXNG_API_URL',
      },
    ],
  };

  getUIConfigSections() {
    return this.uiConfigSections;
  }
  getCurrentConfig(): Config {
    return {
      ...this.currentConfig,
      modelProviders: this.currentConfig.modelProviders.map(visibleProvider),
    };
  }
  async updateConfig(key: string, value: unknown) {
    if (key !== 'search.searxngURL' || typeof value !== 'string')
      throw new Error('Unknown setting.');
    if (value && (new URL(value).protocol !== 'https:' || value.length > 2048))
      throw new Error('Use an HTTPS search endpoint.');
    await this.store.create('settings', 'search', {});
    await this.store.patch('settings', 'search', { searxngURL: value.trim() });
  }
  config(type: string, raw: Record<string, any>) {
    if (
      Object.hasOwn(localEndpoints, type) &&
      (!localEndpoints[type] || localEndpoints[type] !== raw.baseURL)
    )
      throw new Error('Use the endpoint configured by your Qknow operator.');
    if (!Object.hasOwn(providers, type) || type === 'perplexity')
      throw new Error('Unsupported provider.');
    if (
      type === 'openai' &&
      ![
        'https://api.openai.com/v1',
        'https://openrouter.ai/api/v1',
        'https://ai-gateway.vercel.sh/v1',
      ].includes(raw.baseURL)
    )
      throw new Error('Choose a supported hosted model endpoint.');
    return providers[type].parseAndValidate(raw);
  }
  async addModelProvider(type: string, name: string, raw: Record<string, any>) {
    const item: ConfigModelProvider = {
      id: crypto.randomUUID(),
      type,
      name: name.slice(0, 100),
      config: this.config(type, raw),
      embeddingModels: [],
      chatModels: [],
      hash: '',
    };
    await this.store.create('providers', item.id, item);
    return item;
  }
  async updateModelProvider(
    id: string,
    name: string,
    raw: Record<string, any>,
  ) {
    const old = await this.store.get<ConfigModelProvider>('providers', id);
    if (!old) throw new Error('Provider not found.');
    const config = this.config(old.type, {
      ...raw,
      apiKey: raw.apiKey === masked ? old.config.apiKey : raw.apiKey,
    });
    const saved = await this.store.patch<ConfigModelProvider>('providers', id, {
      name: name.slice(0, 100),
      config,
    });
    if (!saved) throw new Error('Provider not found.');
    return saved;
  }
  async removeModelProvider(id: string) {
    if (id === builtin.id) throw new Error('Built-in provider.');
    await this.store.remove('providers', id);
  }
  async addProviderModel(
    id: string,
    type: 'chat' | 'embedding',
    model: { key: string; name: string },
  ) {
    const p = await this.store.get<ConfigModelProvider>('providers', id);
    if (
      !p ||
      !['chat', 'embedding'].includes(type) ||
      !model?.key ||
      !model?.name
    )
      throw new Error('Invalid model.');
    const field = type === 'chat' ? 'chatModels' : 'embeddingModels';
    await this.store.patch('providers', id, {
      [field]: [
        ...p[field].filter((m) => m.key !== model.key),
        { key: model.key, name: model.name },
      ],
    });
    return model;
  }
  async removeProviderModel(
    id: string,
    type: 'chat' | 'embedding',
    key: string,
  ) {
    const p = await this.store.get<ConfigModelProvider>('providers', id);
    if (!p) throw new Error('Provider not found.');
    const field = type === 'chat' ? 'chatModels' : 'embeddingModels';
    await this.store.patch('providers', id, {
      [field]: p[field].filter((m) => m.key !== key),
    });
  }
}
export async function searchEndpoint() {
  const store = await workspaceStore();
  return (await store.get('settings', 'search'))?.searxngURL || builtinSearch;
}
