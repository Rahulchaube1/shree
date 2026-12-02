export interface QknowChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Built-in zero-config frontier LLM client powering Qknow Sonar, Qknow Labs,
 * Qknow Tasks briefings, and Qknow Pages editorial synthesis.
 */
export const callQknowAi = async (
  messages: QknowChatMessage[],
  opts?: {
    timeoutMs?: number;
    temperature?: number;
    seed?: number;
    model?: string;
  },
): Promise<string | null> => {
  const timeoutMs = opts?.timeoutMs ?? 20000;

  // 1. Prefer OpenAI directly when OPENAI_API_KEY is configured
  if (process.env.OPENAI_API_KEY) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages,
          temperature: opts?.temperature ?? 0.35,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text && text.length > 15) return text;
      }
    } catch {
      // fall through to built-in zero-key engine
    }
  }

  // 2. Built-in zero-key Qknow Sonar AI endpoint (clean payload without unsupported temperature/seed)
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('https://text.pollinations.ai/openai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Qknow/1.0',
        },
        body: JSON.stringify({
          model: opts?.model || 'openai',
          messages,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.ok) {
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content?.trim();
        if (content && content.length >= 15) return content;
        return null;
      }

      // If Pollinations returns a short cooldown (<= 7s), wait cleanly and retry once
      if (attempt === 0 && (res.status === 402 || res.status === 429)) {
        const errText = await res.text().catch(() => '');
        const match = errText.match(/Retry after (\d+)s/i);
        const waitSec = match ? parseInt(match[1], 10) : 99;
        if (waitSec > 0 && waitSec <= 7) {
          await new Promise((r) => setTimeout(r, (waitSec + 0.6) * 1000));
          continue;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  return null;
};
