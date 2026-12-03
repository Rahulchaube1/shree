import type { Chunk } from './types';

export const periods = ['any', 'day', 'week', 'month', 'year'] as const;
export type SearchPeriod = (typeof periods)[number];
export type SearchFilters = { period: SearchPeriod; domains: string[] };
export const defaultFilters: SearchFilters = { period: 'any', domains: [] };

export function publicDomain(value: string): string | null {
  const host = value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '')
    .replace(/^www\./, '');
  return host.length <= 253 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)
    ? host
    : null;
}

export function socialReply(question: string): string | null {
  const q = question
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[!?.…,🙏👋🙂😊\uFE0F]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (
    /^(?:hi+|hii+|hey+|helo+|hell+o+|heyy+a?|howdy|good (?:morning|afternoon|evening))(?: (?:there|again|qknows?|everyone))?$/.test(
      q,
    )
  )
    return 'Hi! What would you like to explore?';
  if (
    /^(?:thanks(?: a lot)?|thank you(?: so much)?|thx|ty)(?: qknows?)?$/.test(q)
  )
    return 'You’re welcome!';
  if (/^(?:नमस्ते|नमस्कार|namaste)$/.test(q))
    return 'नमस्ते! आप क्या जानना चाहेंगे?';
  if (/^(?:धन्यवाद|शुक्रिया)$/.test(q)) return 'आपका स्वागत है!';
  return null;
}

export function searchTopic(
  question: string,
  history: { role: string; content: string }[],
) {
  if (
    !/^(?:(?:and |but )?(?:what|how) about\b|and (?:in|for|during)\b|what (?:changed|else)\b|tell me more\b|(?:compare|explain|expand on) (?:them|it|that|those|the two)\b|what (?:are|were) (?:its|their|the) (?:limitations|risks|costs)\b)/i.test(
      question.trim(),
    )
  )
    return question;
  const previous = history
    .slice()
    .reverse()
    .find(
      (m) => m.role === 'user' && m.content.trim() && !socialReply(m.content),
    );
  if (!previous || previous.content === question) return question;
  return previous.content.split('\n')[0].slice(0, 160) + ' — ' + question;
}

export function validSourceLink(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (/^file_id:\/\/[\w-]{1,80}$/.test(value)) return value;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

// Numbered prose citations only. Markdown links, code and private reasoning stay intact.
const citationTokens =
  /<think>[\s\S]*?(?:<\/think>|$)|(?:\x60{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n(?:\x60{3,}|~{3,})|$)|(\x60+)[^\n]*?\1|!?\[[^\]\n]*\]\((?:[^()\n]|\([^()\n]*\))*\)|\[(\d{1,3}(?:\s*,\s*\d{1,3})*)\](?!\()/gi;

// Adjacent citations like [1][2] are individual references, unlike [label](link).
function mapCitations(
  text: string,
  fn: (indices: number[], token: string, offset: number) => string,
) {
  return text.replace(
    citationTokens,
    (token, _code, numbers: string | undefined, offset: number) =>
      numbers ? fn(numbers.split(',').map(Number), token, offset) : token,
  );
}

export type PassageStatus = 'matched' | 'missing' | 'unavailable';
export function comparePassage(page: string, passage: string): PassageStatus {
  const normal = (s: string) => s.normalize('NFC').replace(/\s+/gu, ' ').trim();
  const text = normal(page),
    quote = normal(passage);
  if (!text || quote.length < 24) return 'unavailable';
  return text.includes(quote) ? 'matched' : 'missing';
}

function answerBody(text: string) {
  return text.split(
    /^#{1,6}\s+(?:sources|references|bibliography|works cited)\s*:?\s*$/im,
  )[0];
}

export type CitedPassage = { text: string; sourceIds: number[] };

export function citedPassages(text: string, sources: Chunk[]): CitedPassage[] {
  const rows: CitedPassage[] = [];
  mapCitations(answerBody(text), (ids, token, at) => {
    const valid = ids.filter(
      (i) =>
        i > 0 &&
        i <= sources.length &&
        !!validSourceLink(sources[i - 1]?.metadata?.url),
    );
    if (!valid.length) return token;
    const before = text.slice(0, at).split('\n').at(-1) || '';
    const plain = before
      .replace(/\[(?:\d+(?:\s*,\s*\d+)*)\]/g, '')
      .replace(/^[-#*>|\s]+/, '')
      .replace(/\*\*|__/g, '')
      .trim();
    const sentences = plain.split(/(?<=[.!?。！？])\s+(?=[^\s])/u);
    const snippet = (sentences.at(-1) || '')
      .replace(/^\|\s*|\s*\|$/g, '')
      .trim();
    if (snippet.length < 2) return token;
    const last = rows.at(-1);
    if (last?.text === snippet)
      last.sourceIds = Array.from(new Set([...last.sourceIds, ...valid]));
    else rows.push({ text: snippet, sourceIds: Array.from(new Set(valid)) });
    return token;
  });
  return rows;
}

export function citedSourceIds(text: string, sources: Chunk[]): number[] {
  const matched = new Set<number>();
  mapCitations(answerBody(text), (ids, token) => {
    for (const id of ids)
      if (validSourceLink(sources[id - 1]?.metadata?.url)) matched.add(id);
    return token;
  });
  return [...matched].sort((a, b) => a - b);
}

export function sourceCounts(sources: Chunk[], ids: number[]) {
  const unique = (items: Chunk[]) =>
    new Set(items.map((s) => validSourceLink(s?.metadata?.url)).filter(Boolean))
      .size;
  return {
    total: unique(sources),
    cited: unique(ids.map((id) => sources[id - 1]).filter(Boolean)),
    read: unique(sources.filter((s) => s.metadata.sourcePassage)),
  };
}

export function renderCitations(text: string, sources: Chunk[]) {
  const escape = (v: string) =>
    v
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  return mapCitations(
    text,
    (ids, token) =>
      ids
        .map((id) => {
          const meta = sources[id - 1]?.metadata;
          const url = validSourceLink(meta?.url);
          return url
            ? '<citation href="' +
                escape(url) +
                '" title="' +
                escape(String(meta?.title || 'Source ' + id)) +
                '">' +
                id +
                '</citation>'
            : '[' + id + ']';
        })
        .join('') || token,
  );
}

export function relatedResearch(
  question: string,
  text: string,
  sources: Chunk[],
): string[] {
  const refs = citedSourceIds(text, sources).map((id) => sources[id - 1]);
  const cited = refs.length ? refs : sources;
  const titles = [
    ...new Set(
      cited
        .map((s) =>
          String(s.metadata.title || '')
            .replace(/\s+/g, ' ')
            .trim(),
        )
        .filter(Boolean),
    ),
  ];
  if (!titles.length) return [];
  const topic = question.replace(/\s+/g, ' ').trim().slice(0, 155);
  const questions = [
    'What evidence in “' +
      titles[0].slice(0, 105) +
      '” matters most for my question?',
  ];
  if (titles[1])
    questions.push(
      'Where do “' +
        titles[0].slice(0, 78) +
        '” and “' +
        titles[1].slice(0, 78) +
        '” agree or differ?',
    );
  questions.push('What is still uncertain about “' + topic + '”?');
  return questions;
}

export function citedBibliography(text: string, sources: Chunk[]) {
  const clean = (v: unknown) =>
    String(v || '')
      .replace(/\s+/g, ' ')
      .trim();
  const lines: string[] = [];
  const seen = new Set<string>();
  for (const index of citedSourceIds(text, sources)) {
    const meta = sources[index - 1].metadata;
    const url = validSourceLink(meta.url);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const file = url.startsWith('file_id:');
    lines.push(
      'TY  - ' + (file ? 'GEN' : 'ELEC'),
      'TI  - ' + (clean(meta.title) || (file ? 'Attached document' : url)),
    );
    if (!file) lines.push('UR  - ' + url);
    if (meta.author) lines.push('AU  - ' + clean(meta.author));
    for (const [key, tag] of [
      ['publishedAt', 'PY'],
      ['retrievedAt', 'Y2'],
    ]) {
      const date = clean(meta[key]);
      if (key === 'publishedAt' && /^\d{4}$/.test(date))
        lines.push(tag + '  - ' + date);
      else if (date && Number.isFinite(Date.parse(date)))
        lines.push(
          tag +
            '  - ' +
            new Date(date).toISOString().slice(0, 10).replace(/-/g, '/'),
        );
    }
    lines.push('ER  - ', '');
  }
  return lines.join('\r\n');
}
