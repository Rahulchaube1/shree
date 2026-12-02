// These Gateway routes returned text with the Qknow project's own credentials.
// Check their current catalog price as well before offering a keyless turn.
export const freeAutoOrder = [
  'nvidia/nemotron-3.5-lightning-free',
  'recursive/flint-v1.0',
];
const freeGateway = new Set([...freeAutoOrder, 'reflection/beam-contributor']);

export function routeNotice(provider: string, model: string) {
  if (provider !== 'gateway' && provider !== 'vercel') return;
  if (model.endsWith('-batch')) return 'Batch processing only';
  if (
    model.endsWith('-contributor') ||
    model === 'nvidia/nemotron-3.5-lightning-free'
  )
    return 'The provider may use your prompts and answers to improve its models.';
  switch (model) {
    case 'scaledown/toolcall':
      return 'Tool calls only';
    case 'stealth/glyph-cluster':
      return 'Requires a different Gateway plan';
  }
}

export function isHostedFree(
  provider: string,
  model: string,
  price: string,
  kind: string,
) {
  if (price !== 'Free' || kind !== 'chat') return false;
  if (provider === 'gateway') return freeGateway.has(model);
  return provider === 'openrouter' || provider === 'huggingface';
}

export function canChat(provider: string, model: string, kind: string) {
  return (
    kind === 'chat' &&
    !(
      ['vercel', 'gateway'].includes(provider) &&
      (model.endsWith('-batch') ||
        ['scaledown/toolcall', 'stealth/glyph-cluster'].includes(model))
    )
  );
}

// A named selection supplies one model. Automatic selection can advance only
// until the first visible token, so a partial answer always has one author.
export async function* streamModelChoices(
  models: string[],
  open: (model: string) => AsyncIterable<string>,
): AsyncGenerator<string> {
  for (let index = 0; index < models.length; index++) {
    let started = false;
    try {
      for await (const chunk of open(models[index])) {
        started = true;
        yield chunk;
      }
      return;
    } catch (error) {
      if (started || index === models.length - 1) throw error;
    }
  }
}
