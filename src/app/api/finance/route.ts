import YahooFinance from 'yahoo-finance2';
import { searchBingNews } from '@/lib/searxng';

export const dynamic = 'force-dynamic';

const yf = new YahooFinance({
  suppressNotices: ['yahooSurvey'],
});

const DEFAULT_INDICES = ['^GSPC', '^IXIC', '^DJI', 'BTC-USD'];
const DEFAULT_HEATMAP = [
  'NVDA',
  'AAPL',
  'MSFT',
  'GOOGL',
  'AMZN',
  'META',
  'TSLA',
  'AMD',
  'NFLX',
  'PLTR',
  'JPM',
  'ETH-USD',
];

const cache = new Map<string, { ts: number; data: any }>();
const TTL_MS = 45 * 1000;

const fetchQuoteSafe = async (symbol: string) => {
  try {
    const q: any = await yf.quote(symbol, {}, { validateResult: false });
    if (!q) return null;
    return {
      symbol: q.symbol,
      shortName: q.shortName || q.longName || symbol,
      exchange: q.fullExchangeName || q.exchange || '',
      currency: q.currency || 'USD',
      marketState: q.marketState || 'CLOSED',
      price: q.regularMarketPrice ?? 0,
      change: q.regularMarketChange ?? 0,
      changePercent: q.regularMarketChangePercent ?? 0,
      previousClose: q.regularMarketPreviousClose,
      open: q.regularMarketOpen,
      dayHigh: q.regularMarketDayHigh,
      dayLow: q.regularMarketDayLow,
      volume: q.regularMarketVolume,
      marketCap: q.marketCap,
      fiftyTwoWeekLow: q.fiftyTwoWeekLow,
      fiftyTwoWeekHigh: q.fiftyTwoWeekHigh,
      trailingPE: q.trailingPE,
      forwardPE: q.forwardPE,
      dividendYield: q.dividendYield,
      eps: q.epsTrailingTwelveMonths,
      website: q.website,
    };
  } catch {
    return null;
  }
};

export const GET = async (req: Request) => {
  try {
    const params = new URL(req.url).searchParams;
    const symbolParam = params.get('symbol')?.trim().toUpperCase();
    const watchlistParam = params.get('watchlist')?.trim();

    if (symbolParam) {
      const cacheKey = `sym:${symbolParam}`;
      const cached = cache.get(cacheKey);
      if (cached && Date.now() - cached.ts < TTL_MS) {
        return Response.json(cached.data, { status: 200 });
      }

      const [quote, c1d, c5d, c1m, c3m, c1y, news] = await Promise.all([
        fetchQuoteSafe(symbolParam),
        yf
          .chart(
            symbolParam,
            {
              period1: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
              period2: new Date(),
              interval: '5m',
            },
            { validateResult: false },
          )
          .catch(() => null) as Promise<any>,
        yf
          .chart(
            symbolParam,
            {
              period1: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
              period2: new Date(),
              interval: '15m',
            },
            { validateResult: false },
          )
          .catch(() => null) as Promise<any>,
        yf
          .chart(
            symbolParam,
            {
              period1: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
              interval: '1d',
            },
            { validateResult: false },
          )
          .catch(() => null) as Promise<any>,
        yf
          .chart(
            symbolParam,
            {
              period1: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
              interval: '1d',
            },
            { validateResult: false },
          )
          .catch(() => null) as Promise<any>,
        yf
          .chart(
            symbolParam,
            {
              period1: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
              interval: '1d',
            },
            { validateResult: false },
          )
          .catch(() => null) as Promise<any>,
        searchBingNews(`${symbolParam.replace('^', '')} stock earnings news`, 5).catch(
          () => [],
        ),
      ]);

      if (!quote) {
        return Response.json(
          { message: `Symbol "${symbolParam}" not found` },
          { status: 404 },
        );
      }

      const mapChart = (c: any) =>
        c?.quotes?.length
          ? {
              timestamps: c.quotes
                .filter((p: any) => p.close != null)
                .map((p: any) => new Date(p.date).getTime()),
              prices: c.quotes
                .filter((p: any) => p.close != null)
                .map((p: any) => p.close),
            }
          : null;

      const payload = {
        quote,
        news: news.map((n) => ({
          title: n.title,
          url: n.url,
          content: n.content,
          source: n.author,
          publishedDate: n.publishedDate,
        })),
        chartData: {
          '1D': mapChart(c1d),
          '5D': mapChart(c5d),
          '1M': mapChart(c1m),
          '3M': mapChart(c3m),
          '1Y': mapChart(c1y),
        },
      };

      cache.set(cacheKey, { ts: Date.now(), data: payload });
      return Response.json(payload, { status: 200 });
    }

    const extraSymbols = watchlistParam
      ? watchlistParam
          .split(',')
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      : [];
    const cacheKey = `overview:${extraSymbols.join(',')}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.ts < TTL_MS) {
      return Response.json(cached.data, { status: 200 });
    }

    const allSymbols = Array.from(
      new Set([...DEFAULT_INDICES, ...DEFAULT_HEATMAP, ...extraSymbols]),
    );
    const settled = await Promise.all(allSymbols.map(fetchQuoteSafe));
    const bySymbol = new Map<string, any>();
    for (const q of settled) {
      if (q) bySymbol.set(q.symbol, q);
    }

    const payload = {
      indices: DEFAULT_INDICES.map((s) => bySymbol.get(s)).filter(Boolean),
      heatmap: DEFAULT_HEATMAP.map((s) => bySymbol.get(s)).filter(Boolean),
      watchlist: extraSymbols.map((s) => bySymbol.get(s)).filter(Boolean),
      updatedAt: new Date().toISOString(),
    };

    cache.set(cacheKey, { ts: Date.now(), data: payload });
    return Response.json(payload, { status: 200 });
  } catch (err) {
    console.error('Error in /api/finance:', err);
    return Response.json(
      { message: 'Failed to load market telemetry' },
      { status: 500 },
    );
  }
};
