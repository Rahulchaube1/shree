import 'server-only';
import { gatewayTierModels } from './gatewayTier';
import { workspaceStore } from '@/lib/account/service';
import { gatewayToken, ModelResponseError } from '@/lib/qknowAi';
import { canChat, freeAutoOrder, isHostedFree, routeNotice } from './routing';
import type { CatalogPage, Offer, Price } from './types';

type Entry = Omit<Offer, 'access'>;
type Service = {
  id: string;
  name: string;
  endpoint?: string;
  site?: string;
  items: Entry[];
};
type Key = { provider: string; endpoint: string; token: string };
type Catalog = { services: Map<string, Service>; offline: string[] };

const HOUR = 60 * 60 * 1000;
const publicSources = {
  gateway: 'https://ai-gateway.vercel.sh/v1/models',
  openrouter: 'https://openrouter.ai/api/v1/models',
  huggingface: 'https://router.huggingface.co/v1/models',
  directory: 'https://models.dev/api.json',
};
const endpoints: Record<string, [string, string]> = {
  gateway: ['Vercel AI Gateway', 'https://ai-gateway.vercel.sh/v1'],
  openrouter: ['OpenRouter', 'https://openrouter.ai/api/v1'],
  huggingface: ['Hugging Face', 'https://router.huggingface.co/v1'],
  openai: ['OpenAI', 'https://api.openai.com/v1'],
  anthropic: ['Anthropic', 'https://api.anthropic.com/v1'],
  google: [
    'Google AI Studio',
    'https://generativelanguage.googleapis.com/v1beta/openai',
  ],
  groq: ['Groq', 'https://api.groq.com/openai/v1'],
  mistral: ['Mistral', 'https://api.mistral.ai/v1'],
  xai: ['xAI', 'https://api.x.ai/v1'],
  cerebras: ['Cerebras', 'https://api.cerebras.ai/v1'],
  perplexity: ['Perplexity', 'https://api.perplexity.ai'],
};
function publicHttps(value?: string) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      !url.port &&
      /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url.hostname) &&
      !/[{}$]/.test(value)
    )
      return url.href.replace(/\/$/, '');
  } catch {}
}
function rate(value: unknown, multiplier = 1) {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim()))
    return;
  const n = Number(value) * multiplier;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
function pricing(input?: number, output?: number): Price {
  if ((input || 0) > 0 || (output || 0) > 0) return 'Paid';
  if (input === 0 && output === 0) return 'Free';
  return 'Variable';
}
const modality = (ins: string[] = [], outs: string[] = [], type?: string) =>
  (!type || type === 'language') &&
  ins.includes('text') &&
  outs.includes('text')
    ? 'chat'
    : type && type !== 'language'
      ? type
      : outs[0] || 'other';

function servicesFor(source: keyof typeof publicSources, data: any): Service[] {
  if (source === 'directory')
    return Object.entries(data).flatMap(([id, raw]) => {
      const p = raw as any;
      if (!/^[a-z0-9._-]{1,100}$/i.test(id) || !p.models) return [];
      const endpoint =
        endpoints[id]?.[1] ||
        (p.npm === '@ai-sdk/openai-compatible'
          ? publicHttps(p.api)
          : undefined);
      const service = p.name || id;
      const items: Entry[] = Object.values(p.models).map((raw) => {
        const m = raw as any,
          input = rate(m.cost?.input),
          output = rate(m.cost?.output);
        const kind = m.family?.toLowerCase().includes('embedding')
          ? 'embedding'
          : modality(m.modalities?.input, m.modalities?.output);
        return {
          provider: id,
          service,
          key: m.id,
          name: m.name || m.id,
          kind,
          input,
          output,
          price: pricing(input, output),
          context: rate(m.limit?.context),
        };
      });
      return [{ id, name: service, endpoint, site: publicHttps(p.doc), items }];
    });
  const [service, endpoint] = endpoints[source];
  const items: Entry[] = data.data.map((m: any) => {
    const arch = m.architecture || {};
    const input = rate(m.pricing?.input ?? m.pricing?.prompt, 1e6);
    const output = rate(m.pricing?.output ?? m.pricing?.completion, 1e6);
    const price =
      source === 'huggingface' &&
      m.providers?.some((x: any) => x.is_free === true)
        ? 'Free'
        : pricing(input, output);
    return {
      provider: source,
      service,
      key: m.id,
      name: m.name || m.id,
      kind: modality(
        m.modalities?.input || arch.input_modalities,
        m.modalities?.output || arch.output_modalities,
        m.type,
      ),
      input,
      output,
      price,
      context: rate(
        m.context_window ??
          m.context_length ??
          m.providers?.[0]?.context_length,
      ),
    };
  });
  return [
    {
      id: source,
      name: service,
      endpoint,
      site: new URL(endpoint).origin,
      items,
    },
  ];
}
type Source = keyof typeof publicSources;
const sourceCache = new Map<
  Source,
  { expires: number; data: Service[]; offline: boolean }
>();
const fetching = new Map<
  Source,
  Promise<{ data: Service[]; offline: boolean }>
>();

async function readSource(source: Source) {
  const cached = sourceCache.get(source);
  if (cached && cached.expires > Date.now()) return cached;
  const pending = fetching.get(source);
  if (pending) return pending;
  const request = (async () => {
    let data = cached?.data || [];
    let offline = false;
    try {
      const response = await fetch(publicSources[source], {
        cache: 'no-store',
        signal: AbortSignal.timeout(9500),
      });
      if (!response.ok) throw new Error();
      const next = servicesFor(source, await response.json());
      if (!next.some((service) => service.items.length)) throw new Error();
      data = next;
    } catch {
      offline = true;
    }
    const result = {
      data,
      offline,
      expires: Date.now() + (offline ? 60000 : HOUR),
    };
    sourceCache.set(source, result);
    return result;
  })().finally(() => fetching.delete(source));
  fetching.set(source, request);
  return request;
}

let current: Promise<Catalog> | undefined;
let expiry = 0;
async function refresh(): Promise<Catalog> {
  const sources = Object.keys(publicSources) as Source[];
  const snapshots = await Promise.all(sources.map(readSource));
  const results = snapshots.map((s) => s.data);
  const offline = sources.filter((_, i) => snapshots[i].offline);
  const services = new Map<string, Service>();
  for (const service of [
    ...results[3],
    ...results[0],
    ...results[1],
    ...results[2],
  ]) {
    const prior = services.get(service.id);
    if (prior) {
      // Live routing catalogs are authoritative for the models that an endpoint serves.
      service.site = prior.site || service.site;
    }
    services.set(service.id, service);
  }
  expiry = Date.now() + (offline.length ? 60000 : HOUR);
  return { services, offline };
}
function catalog() {
  if (!current || Date.now() >= expiry) {
    expiry = Date.now() + 30000;
    current = refresh().catch((err) => {
      current = undefined;
      throw err;
    });
  }
  return current;
}
const builtInKey = async (id: string) =>
  id === 'gateway'
    ? await gatewayToken()
    : id === 'openrouter'
      ? process.env.OPENROUTER_API_KEY
      : id === 'huggingface'
        ? process.env.HF_TOKEN
        : undefined;
async function hubCards(params: URLSearchParams): Promise<CatalogPage> {
  const url = new URL('https://huggingface.co/api/models');
  url.search = new URLSearchParams({
    search: (params.get('q') || '').trim().slice(0, 220),
    sort: 'downloads',
    direction: '-1',
    limit: '60',
  }).toString();
  const cursor = params.get('cursor');
  if (cursor && cursor.length <= 4096) url.searchParams.set('cursor', cursor);
  const offset = Math.max(0, Number(params.get('offset')) || 0);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error('Hub unavailable');
    const cards = (await res.json()) as { id: string; pipeline_tag?: string }[];
    const items: Offer[] = cards
      .filter((c) => c.id)
      .map((c) => ({
        key: c.id,
        name: c.id,
        provider: 'hub',
        service: 'Hugging Face Hub',
        kind: c.pipeline_tag || 'model',
        price: 'Variable',
        access: 'external',
        site:
          'https://huggingface.co/' +
          c.id.split('/').map(encodeURIComponent).join('/'),
      }));
    const link = res.headers.get('link')?.match(/<([^>]+)>;\s*rel="next"/)?.[1];
    const nextCursor = link
      ? new URL(link).searchParams.get('cursor') || undefined
      : undefined;
    return { items, offset, total: null, nextCursor, offline: [] };
  } catch {
    return { items: [], offset, total: null, offline: ['Hugging Face Hub'] };
  }
}
export async function browse(params: URLSearchParams): Promise<CatalogPage> {
  if (params.get('show') === 'hub') return hubCards(params);
  const [{ services, offline }, store, gatewayTier] = await Promise.all([
    catalog(),
    workspaceStore(),
    gatewayTierModels(),
  ]);
  const connections = await store.list<Key>('settings');
  const connected = new Map(
    connections
      .filter((x) => x.provider && x.token)
      .map((x) => [x.provider, x.endpoint]),
  );
  const ready = new Set(
    (
      await Promise.all(
        ['gateway', 'openrouter', 'huggingface'].map(
          async (id) => [id, !!(await builtInKey(id))] as const,
        ),
      )
    )
      .filter((x) => x[1])
      .map((x) => x[0]),
  );
  const words = (params.get('q') || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const price = params.get('price'),
    show = params.get('show') || 'chat';
  const offset = Math.max(0, Math.trunc(Number(params.get('offset'))) || 0);
  const filtered: Offer[] = [];
  // Sort groups by usability so a shared model opens immediately when possible.
  const active = (p: Service) =>
    ready.has(p.id) || (p.endpoint && connected.get(p.id) === p.endpoint);
  const order = (p: Service) => (active(p) ? 0 : p.endpoint ? 1 : 2);
  for (const p of [...services.values()].sort(
    (a, b) => order(a) - order(b) || a.name.localeCompare(b.name),
  )) {
    for (const m of p.items) {
      if ((show !== 'all' && m.kind !== 'chat') || (price && price !== m.price))
        continue;
      const supported = canChat(p.id, m.key, m.kind);
      const bundled =
        ready.has(p.id) &&
        (p.id !== 'gateway' || gatewayEligible(gatewayTier, m.key));
      const personal = !!p.endpoint && connected.get(p.id) === p.endpoint;
      const hosted = bundled && isHostedFree(p.id, m.key, m.price, m.kind);
      const access =
        !supported || !p.endpoint
          ? 'external'
          : m.price === 'Free'
            ? hosted
              ? 'ready'
              : 'external'
            : bundled || personal
              ? 'ready'
              : 'connect';
      if (show === 'ready' && access !== 'ready') continue;
      if (
        show !== 'all' &&
        (access === 'external' || (price === 'Free' && !hosted))
      )
        continue;
      const text = (
        m.key +
        ' ' +
        m.name +
        ' ' +
        p.id +
        ' ' +
        p.name
      ).toLowerCase();
      if (!words.every((word) => text.includes(word))) continue;
      filtered.push({
        ...m,
        access,
        site: p.site || (p.endpoint && new URL(p.endpoint).origin),
        notice:
          routeNotice(p.id, m.key) ||
          (p.id === 'gateway' && !bundled && supported
            ? 'Requires funded Gateway access'
            : undefined),
      });
    }
  }
  filtered.sort(
    (a, b) =>
      Number(b.price === 'Free' && b.access === 'ready') -
      Number(a.price === 'Free' && a.access === 'ready'),
  );
  return {
    items: filtered.slice(offset, offset + 60),
    total: filtered.length,
    offset,
    offline,
  };
}
export async function setConnection(
  id: string,
  token: string | null,
  expectedOrigin?: string,
) {
  const { services } = await catalog();
  const provider = services.get(id);
  if (!provider?.endpoint)
    throw new Error('This service requires its own application.');
  const store = await workspaceStore();
  const key = 'model-key:' + id;
  if (token === null) {
    await store.remove('settings', key);
    return;
  }
  if (expectedOrigin !== new URL(provider.endpoint).origin)
    throw new Error('The provider address changed. Reopen the picker.');
  if (token.trim().length < 8 || token.length > 2048 || /[\r\n]/.test(token))
    throw new Error('Enter a valid provider API key.');
  const data: Key = {
    provider: id,
    token: token.trim(),
    endpoint: provider.endpoint,
  };
  await store.create('settings', key, data);
  await store.patch('settings', key, data);
}
export async function providerOrigin(id: string) {
  const p = (await catalog()).services.get(id);
  return p?.endpoint ? new URL(p.endpoint).origin : undefined;
}
export async function compatibleServices() {
  const [{ services }, store] = await Promise.all([
    catalog(),
    workspaceStore(),
  ]);
  const keys = await store.list<Key>('settings');
  const attached = new Map(
    keys.filter((k) => k.token).map((k) => [k.provider, k.endpoint]),
  );
  return [...services.values()]
    .filter((s) => s.endpoint)
    .map((s) => ({
      id: s.id,
      name: s.name,
      origin: new URL(s.endpoint!).origin,
      connected: attached.get(s.id) === s.endpoint,
    }))
    .sort(
      (a, b) =>
        Number(b.connected) - Number(a.connected) ||
        a.name.localeCompare(b.name),
    );
}

function gatewayEligible(tier: Set<string>, model: string) {
  return process.env.QKNOW_GATEWAY_TIER === 'paid' || tier.has(model);
}

export async function freeAutoEndpoint() {
  const [source, token, tier] = await Promise.all([
    readSource('gateway'),
    builtInKey('gateway'),
    gatewayTierModels(),
  ]);
  const service = source.data[0];
  const models = freeAutoOrder.filter((id) =>
    service?.items.some(
      (m) =>
        m.key === id &&
        gatewayEligible(tier, id) &&
        isHostedFree('gateway', id, m.price, m.kind),
    ),
  );
  if (!token || !service?.endpoint || !models.length)
    throw new ModelResponseError(
      'Qknow Free is temporarily unavailable. Please retry shortly.',
    );
  return {
    endpoint: service.endpoint,
    token,
    model: models[0],
    alternatives: models.slice(1),
    hosted: true,
  };
}

export async function resolveOffer(id: string, model: string, custom = false) {
  // models.dev also lists the same Vercel endpoint under its directory ID.
  if (!custom && id === 'vercel') id = 'gateway';
  const service =
    id === 'gateway' || id === 'openrouter' || id === 'huggingface'
      ? (await readSource(id)).data[0]
      : (await catalog()).services.get(id);
  const offer = service?.items.find((m) => m.key === model);
  if (
    !service?.endpoint ||
    (custom
      ? !/^[a-z0-9][a-z0-9._:/@+-]{0,199}$/i.test(model)
      : !offer || !canChat(id, model, offer.kind))
  )
    throw new ModelResponseError(
      'This model is unavailable for chat. Choose Qknow Free or another model.',
    );
  if (!custom && offer?.price === 'Free') {
    const token =
      isHostedFree(id, model, offer.price, offer.kind) &&
      (id !== 'gateway' || gatewayEligible(await gatewayTierModels(), model)) &&
      (await builtInKey(id));
    if (!token)
      throw new ModelResponseError(
        'This model is listed by its provider and is unavailable in Qknow. Choose Qknow Free.',
      );
    return { endpoint: service.endpoint, model, token, hosted: true };
  }
  const key = await (
    await workspaceStore()
  ).get<Key>('settings', 'model-key:' + id);
  if (key?.token && key.endpoint === service.endpoint)
    return {
      endpoint: service.endpoint,
      model,
      token: key.token,
      hosted: false,
    };
  if (
    !custom &&
    id === 'gateway' &&
    !gatewayEligible(await gatewayTierModels(), model)
  ) {
    throw new ModelResponseError(
      'This model requires funded Gateway access. Choose a ready model or connect a funded provider account.',
    );
  }
  const token = !custom && (await builtInKey(id));
  if (!token)
    throw new ModelResponseError(
      'This model requires provider access. You can switch to Qknow Free.',
    );
  return { endpoint: service.endpoint, model, token, hosted: true };
}
