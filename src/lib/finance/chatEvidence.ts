import 'server-only';
import type { AnswerFact } from '../answerEvidence';
import { closing, overnight } from './desks';
import { closeSeries } from './insights';
import { filings } from './research';

const indexNames = {
  '^GSPC': 'S&P 500',
  '^IXIC': 'Nasdaq Composite',
  '^DJI': 'Dow Jones Industrial Average',
} as const;

// The instrument is only a locator. Every value and check comes from the data providers.
export async function financeAnswerFact(
  question: string,
  instrument?: string,
): Promise<AnswerFact | null> {
  const dates =
    question.match(/\b(?:19|20)\d{2}(?:-\d{2}(?:-\d{2})?)?\b/g) || [];
  const inPeriod = (day: string) => dates.every((date) => day.startsWith(date));
  if (
    /\b(?:forecast|predict\w*|next (?:week|month|year)|tomorrow)\b/i.test(
      question,
    )
  )
    return null;
  if (/\b(?:EFFR|effective (?:federal|fed) funds rate)\b/i.test(question)) {
    const rate = await overnight();
    const record = rate.receipt ? rate : rate.priorCheck;
    if (record?.receipt && inPeriod(record.date))
      return {
        statement:
          'The effective federal funds rate was ' +
          record.rate.toFixed(2) +
          '% on ' +
          record.date +
          '.',
        receipt: record.receipt,
      };
    return null;
  }
  if (/\b(?:clos(?:e|ed|es|ing)|end.of.day)\b/i.test(question)) {
    const symbol = /S&P\s*500|\^GSPC/i.test(question)
      ? '^GSPC'
      : /Nasdaq Composite|\^IXIC/i.test(question)
        ? '^IXIC'
        : /Dow Jones Industrial Average|\bDJIA\b|\^DJI/i.test(question)
          ? '^DJI'
          : instrument;
    if (symbol && Object.hasOwn(closeSeries, symbol)) {
      const index = symbol as keyof typeof closeSeries;
      const { item } = await closing(index);
      if (item && inPeriod(item.day))
        return {
          statement:
            indexNames[index] +
            ' closed at ' +
            item.value.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }) +
            ' points on ' +
            item.day +
            '.',
          receipt: item.receipt,
        };
    }
  }
  if (/\b(?:filings?|10-[QK]|8-K|20-F|6-K|40-F|DEF 14A)\b/i.test(question)) {
    const ticker =
      question.match(/\$([A-Z]{1,6}(?:[.-][AB])?)\b/i)?.[1].toUpperCase() ||
      instrument;
    if (!ticker || !/^[A-Z]{1,6}(?:[.-][AB])?$/.test(ticker)) return null;
    const form = question
      .match(/\b(?:10-[QK]|8-K|20-F|6-K|40-F|DEF 14A)(?:\/A)?\b/i)?.[0]
      .toUpperCase();
    const { rows } = await filings(ticker);
    const record = rows.find(
      (row) => (!form || row.form === form) && inPeriod(row.date),
    );
    if (record?.receipt)
      return {
        statement:
          ticker +
          ' filed Form ' +
          record.form +
          ' with the SEC on ' +
          record.date +
          '.',
        receipt: record.receipt,
      };
  }
  return null;
}
