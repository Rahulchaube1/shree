import { readLines } from './readLines';
import { streamModelChoices } from './models/catalog/routing';
import { getVercelOidcToken } from '@vercel/oidc';
export interface QknowChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}
export async function gatewayToken() {
  if (process.env.AI_GATEWAY_API_KEY) return process.env.AI_GATEWAY_API_KEY;
  try {
    return await getVercelOidcToken();
  } catch {
    return null;
  }
}
export async function callQknowAi(
  messages: QknowChatMessage[],
  opts?: {
    timeoutMs?: number;
    temperature?: number;
    seed?: number;
    model?: string;
  },
) {
  const direct = process.env.OPENAI_API_KEY;
  const token = direct || (await gatewayToken());
  if (!token) return null;
  try {
    const res = await fetch(
      direct
        ? 'https://api.openai.com/v1/chat/completions'
        : 'https://ai-gateway.vercel.sh/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify({
          model: direct
            ? 'gpt-4o-mini'
            : process.env.QKNOW_CHAT_MODEL || 'google/gemini-2.5-flash',
          messages,
          temperature: opts?.temperature ?? 0.35,
        }),
        signal: AbortSignal.timeout(opts?.timeoutMs ?? 30000),
        cache: 'no-store',
      },
    );
    if (!res.ok) return null;
    const answer = (await res.json()).choices?.[0]?.message?.content;
    return typeof answer === 'string' && answer.trim() ? answer.trim() : null;
  } catch {
    return null;
  }
}

export type ChatEndpoint = {
  endpoint: string;
  model: string;
  token: string;
  alternatives?: string[];
  hosted?: boolean;
};
export class ModelResponseError extends Error {}
export async function* streamQknowAnswer(
  messages: QknowChatMessage[],
  selected?: ChatEndpoint,
  signal?: AbortSignal,
  firstTokenMs?: number,
) {
  if (selected?.alternatives?.length) {
    yield* streamModelChoices(
      [selected.model, ...selected.alternatives],
      async function* (model) {
        const choice = { ...selected!, model };
        if (
          !firstTokenMs ||
          !signal ||
          model === selected!.alternatives!.at(-1)
        ) {
          yield* streamEndpoint(messages, choice, signal);
          return;
        }
        const starting = new AbortController();
        const timer = setTimeout(() => starting.abort(), firstTokenMs);
        try {
          for await (const part of streamEndpoint(
            messages,
            choice,
            AbortSignal.any([signal, starting.signal]),
          )) {
            if (part.trim()) clearTimeout(timer);
            yield part;
          }
        } finally {
          clearTimeout(timer);
        }
      },
    );
    return;
  }
  yield* streamEndpoint(messages, selected, signal);
}

async function* streamEndpoint(
  messages: QknowChatMessage[],
  selected?: ChatEndpoint,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const direct = process.env.OPENAI_API_KEY;
  const connection =
    selected ||
    (direct
      ? {
          endpoint: 'https://api.openai.com/v1',
          model: 'gpt-4o-mini',
          token: direct,
        }
      : {
          endpoint: 'https://ai-gateway.vercel.sh/v1',
          model: process.env.QKNOW_CHAT_MODEL || 'google/gemini-2.5-flash',
          token: await gatewayToken(),
        });
  if (!connection.token)
    throw new ModelResponseError('This model needs a connected provider key.');
  const call = (path: string, body: object) =>
    fetch(connection.endpoint.replace(/\/$/, '') + '/' + path, {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      headers: {
        Authorization: 'Bearer ' + connection.token,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({ model: connection.model, ...body, stream: true }),
      signal: signal || AbortSignal.timeout(110000),
    });
  let response: Response;
  try {
    response = await call('chat/completions', { messages });
    if ([400, 404, 405, 422].includes(response.status)) {
      const description = (await response.text()).slice(0, 3000);
      if (
        /responses(?: api| endpoint)|(?:use|use the|v1)\/responses|not a chat model/i.test(
          description,
        )
      ) {
        response = await call('responses', { input: messages });
      }
    }
  } catch {
    throw new ModelResponseError(
      'The model service could not be reached. Please retry.',
    );
  }
  if (!response.ok || !response.body) {
    const reason =
      response.status === 401 || response.status === 403
        ? selected?.hosted === false
          ? 'The provider declined this key or model. Check its access or choose Qknow Free.'
          : 'The provider declined access to this model. Choose another model or retry later.'
        : response.status === 402
          ? 'The provider requires credits for this model.'
          : response.status === 429
            ? 'The provider is busy or its rate limit was reached. Please retry shortly.'
            : 'The model service could not complete this request. Try again or choose another model.';
    throw new ModelResponseError(reason);
  }
  if (response.headers.get('content-type')?.includes('application/json')) {
    const result = await response.json();
    const answer =
      result.choices?.[0]?.message?.content ||
      result.output_text ||
      result.output
        ?.flatMap((item: any) => item.content || [])
        .filter((part: any) => part.type === 'output_text')
        .map((part: any) => part.text)
        .join('');
    if (typeof answer === 'string' && answer.trim()) {
      yield answer;
      return;
    }
    throw new ModelResponseError('The provider returned an empty answer.');
  }
  let written = false;
  for await (const line of readLines(response.body)) {
    if (!line.startsWith('data:')) continue;
    const data = line.slice(5).trim();
    if (data === '[DONE]') break;
    const event = JSON.parse(data);
    if (
      event.error ||
      event.type === 'response.failed' ||
      event.choices?.some((choice: any) => choice.finish_reason === 'error')
    )
      throw new ModelResponseError(
        'The provider interrupted this answer. Please retry.',
      );
    if (
      event.type === 'response.output_text.delta' &&
      typeof event.delta === 'string'
    ) {
      written = true;
      yield event.delta;
      continue;
    }
    const delta = event.choices?.[0]?.delta;
    const content =
      typeof delta?.content === 'string'
        ? delta.content
        : Array.isArray(delta?.content)
          ? delta.content
              .map((p: any) => (p.type === 'text' ? p.text : ''))
              .join('')
          : '';
    if (content) {
      written = true;
      yield content;
    }
  }
  if (!written)
    throw new ModelResponseError(
      'The provider returned an empty answer. Please retry or choose another model.',
    );
}
