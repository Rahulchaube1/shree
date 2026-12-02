import publishedModels from './gateway-tier.json';

// The inference catalog lists models across all plans. The public model directory
// also publishes each model's interactive type and free-credit plan eligibility.
const directory = 'https://vercel.com/ai-gateway/models?freeTier=true';
let eligible = new Set(publishedModels);
let expires = 0;
let pending: Promise<Set<string>> | undefined;

export function gatewayTierModels() {
  if (expires > Date.now()) return Promise.resolve(eligible);
  if (pending) return pending;
  pending = (async () => {
    try {
      const response = await fetch(directory, {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error();
      const html = await response.text();
      // Read serialized data only. Never execute scripts from the directory.
      const flight = Array.from(
        html.matchAll(
          /<script\b[^>]*>self\.__next_f\.push\((\[1,"[\s\S]*?"\])\)<\/script>/g,
        ),
        (match) => {
          try {
            return String(JSON.parse(match[1])[1]);
          } catch {
            return '';
          }
        },
      ).join('');
      let updated: Set<string> | undefined;
      for (const line of flight.split('\n')) {
        if (
          !line.includes('"availableToFreeTier"') ||
          !line.includes('"models":[')
        )
          continue;
        let data;
        try {
          data = JSON.parse(line.slice(line.indexOf(':') + 1));
        } catch {
          continue;
        }
        const list = data?.[3]?.models;
        if (!Array.isArray(list)) continue;
        const ids = list
          .filter(
            (m) =>
              m?.type === 'chat' &&
              m.availableToFreeTier === true &&
              typeof m.copyString === 'string',
          )
          .map((m) => m.copyString);
        if (ids.length) {
          updated = new Set(ids);
          break;
        }
      }
      if (!updated) throw new Error();
      eligible = updated;
      expires = Date.now() + 6 * 3600000;
    } catch {
      expires = Date.now() + 300000;
    }
    return eligible;
  })().finally(() => {
    pending = undefined;
  });
  return pending;
}
