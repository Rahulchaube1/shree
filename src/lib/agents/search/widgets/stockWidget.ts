import z from 'zod';
import { Widget } from '../types';
import {
  instrument,
  lookup,
  quote,
  quoteRatios,
} from '@/lib/finance/providers';
import { isTicker, type Range } from '@/lib/finance/market';
import formatChatHistoryAsString from '@/lib/utils/formatHistory';

const schema = z.object({
  name: z
    .string()
    .describe(
      "The stock name for example Nvidia, Google, Apple, Microsoft etc. You can also return ticker if you're aware of it otherwise just use the name.",
    ),
  comparisonNames: z
    .array(z.string())
    .max(3)
    .describe(
      "Optional array of up to 3 stock names to compare against the base name (e.g., ['Microsoft', 'GOOGL', 'Meta']). Charts will show percentage change comparison.",
    ),
  notPresent: z
    .boolean()
    .describe('Whether there is no need for the stock widget.'),
});

const systemPrompt = `
<role>
You are a stock ticker/name extractor. You will receive a user follow up and a conversation history.
Your task is to determine if the user is asking about stock information and extract the stock name(s) they want data for.
</role>

<instructions>
- If the user is asking about a stock, extract the primary stock name or ticker.
- If the user wants to compare stocks, extract up to 3 comparison stock names in comparisonNames.
- You can use either stock names (e.g., "Nvidia", "Apple") or tickers (e.g., "NVDA", "AAPL").
- If you cannot determine a valid stock or the query is not stock-related, set notPresent to true.
- If no comparison is needed, set comparisonNames to an empty array.
</instructions>

<output_format>
You must respond in the following JSON format without any extra text, explanations or filler sentences:
{
  "name": string,
  "comparisonNames": string[],
  "notPresent": boolean
}
</output_format>
`;

const widgetRanges: Range[] = ['1D', '5D', '1M', '3M', '6M', '1Y', 'MAX'];
async function resolveInstrument(name: string) {
  const id = name.trim().toUpperCase();
  if (isTicker(id)) {
    try {
      return await quote(id);
    } catch {}
  }
  const matches = await lookup(name);
  if (!matches.length) throw new Error('No matching listing was found.');
  return quote(matches[0].symbol);
}
async function history(id: string) {
  const data = await Promise.all(
    widgetRanges.map(async (range) => {
      try {
        const { bars } = await instrument(id, range);
        return [
          range,
          bars.length
            ? {
                timestamps: bars.map((b) => b.time * 1000),
                prices: bars.map((b) => b.close),
              }
            : null,
        ] as const;
      } catch {
        return [range, null] as const;
      }
    }),
  );
  return Object.fromEntries(data);
}
const stockWidget: Widget = {
  type: 'stockWidget',
  shouldExecute: (classification) =>
    classification.classification.showStockWidget,
  execute: async (input) => {
    const output = await input.llm.generateObject<typeof schema>({
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: `<conversation_history>\n${formatChatHistoryAsString(input.chatHistory)}\n</conversation_history>\n<user_follow_up>\n${input.followUp}\n</user_follow_up>`,
        },
      ],
      schema,
    });

    if (output.notPresent) {
      return;
    }

    try {
      const q = await resolveInstrument(output.name);
      const [chartData, ratios, peers] = await Promise.all([
        history(q.symbol),
        quoteRatios(q.symbol),
        Promise.allSettled(
          (output.comparisonNames || []).slice(0, 3).map(async (name) => {
            const other = await resolveInstrument(name);
            return {
              ticker: other.symbol,
              name: other.name,
              chartData: await history(other.symbol),
            };
          }),
        ),
      ]);
      return {
        type: 'stock',
        llmContext:
          'Dated market quote: ' +
          JSON.stringify({
            symbol: q.symbol,
            name: q.name,
            currency: q.currency,
            price: q.price,
            quoteTime: q.asOf,
            source: q.source,
            previousClose: q.previous,
            dayChangePercent: q.percent,
            volume: q.volume,
          }),
        data: {
          symbol: q.symbol,
          shortName: q.name,
          exchange: q.exchange,
          currency: q.currency,
          asOf: q.asOf,
          source: q.source,
          marketState: q.session,
          regularMarketPrice: q.price,
          regularMarketOpen: q.open ?? undefined,
          ...ratios,
          earningsPerShare: ratios.eps,
          regularMarketChange: q.change ?? undefined,
          regularMarketChangePercent: q.percent ?? undefined,
          regularMarketPreviousClose: q.previous ?? undefined,
          regularMarketDayHigh: q.high ?? undefined,
          regularMarketDayLow: q.low ?? undefined,
          regularMarketVolume: q.volume ?? undefined,
          fiftyTwoWeekLow: q.yearLow ?? undefined,
          fiftyTwoWeekHigh: q.yearHigh ?? undefined,
          chartData,
          comparisonData: peers.flatMap((r) =>
            r.status === 'fulfilled' && r.value.ticker !== q.symbol
              ? [r.value]
              : [],
          ),
        },
      };
    } catch (error: any) {
      return {
        type: 'stock',
        llmContext: 'Failed to fetch stock data.',
        data: {
          error: `Error fetching stock data: ${error.message || error}`,
          ticker: output.name,
        },
      };
    }
  },
};

export default stockWidget;
