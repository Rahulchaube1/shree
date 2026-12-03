import type { Receipt } from './finance/insights';
import type { Chunk } from './types';

export type VerificationReceipt =
  | Receipt
  | {
      label: 'Calculation checked' | 'Quotation verified' | 'Passage located';
      detail: string;
      period: null;
      checkedAt: string;
      sources: Receipt['sources'];
    };
export type AnswerFact = { statement: string; receipt: VerificationReceipt };

const normalize = (value: string) =>
  value.normalize('NFC').replace(/\s+/gu, ' ').trim();

export function quotationLinks(question: string): string[] {
  if (
    !/\b(quot(?:e|es|ed|ing|ation|ations)|verbatim|exact wording)\b/i.test(
      question,
    )
  )
    return [];
  const urls = new Set<string>();
  for (const match of question.matchAll(
    /https:\/\/(?:[^\s<>()\[\]{}"'“”]+|\([^\s<>()]+\))+/giu,
  )) {
    const candidate = match[0].replace(/[.,;:!?]+$/, '');
    if (!URL.canParse(candidate)) continue;
    const url = new URL(candidate);
    if (!url.username && !url.password) urls.add(url.href);
    if (urls.size === 3) break;
  }
  return [...urls];
}

// Compare only a visibly quoted passage to the article at its numbered citation.
export async function checkQuotations(
  answer: string,
  sources: Chunk[],
  readArticle: (url: string) => Promise<string>,
): Promise<AnswerFact[]> {
  if (!sources.length) return [];
  const visible = answer
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`/g, '');
  const quotes =
    /(?:“([^“”\n]{24,350})”|"([^"\n]{24,350})")[.,]?[ \t]*\[(\d{1,3})\](?!\()/gu;
  const pages = new Map<string, Promise<string>>();
  const matches: { passage: string; source: URL }[] = [];
  for (const match of visible.matchAll(quotes)) {
    const passage = normalize(match[1] || match[2]);
    const href = sources[Number(match[3]) - 1]?.metadata?.url;
    if (typeof href !== 'string' || !URL.canParse(href)) continue;
    const source = new URL(href);
    if (source.protocol !== 'https:' || source.username || source.password)
      continue;
    if (
      matches.some(
        (m) => m.passage === passage && m.source.href === source.href,
      )
    )
      continue;
    if (!pages.has(source.href)) {
      pages.set(
        source.href,
        readArticle(source.href)
          .then(normalize)
          .catch(() => ''),
      );
    }
    matches.push({ passage, source });
    if (matches.length === 2) break;
  }
  const checked = await Promise.all(
    matches.map(async ({ passage, source }) => {
      const article = await pages.get(source.href);
      if (!article || !article.includes(passage)) return null;
      return {
        statement: '“' + passage + '”',
        receipt: {
          label: 'Quotation verified',
          detail:
            'Qknows found this exact wording in the text of the cited page.',
          checkedAt: new Date().toISOString(),
          period: null,
          sources: [{ name: source.hostname, url: source.href }],
        },
      } satisfies AnswerFact;
    }),
  );
  return checked.filter((fact) => fact !== null);
}
