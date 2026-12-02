import {
  ranges,
  regions,
  screens,
  isTicker,
  type Range,
  type Region,
  type Screen,
} from '@/lib/finance/market';
import {
  quote,
  quoteRatios,
  quotes,
  movers,
  news,
  instrument,
  lookup,
  MarketError,
} from '@/lib/finance/providers';
import {
  exchangeBook,
  coins,
  optionChain,
  disclosures,
} from '@/lib/finance/globalProviders';
import { editions, type Edition } from '@/lib/finance/world';
import { calendar, company, forecasts } from '@/lib/finance/research';
import {
  overnight,
  economicBoard,
  sectorBoard,
  closing,
  officialWire,
  reporting,
  sectorMarkets,
} from '@/lib/finance/desks';
import { closeSeries, countries, type Country } from '@/lib/finance/insights';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const error = (message: string, status: number) =>
  Response.json({ message }, { status });
const sample = [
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
const legacy = (q: Awaited<ReturnType<typeof quote>>) => ({
  ...q,
  shortName: q.name,
  changePercent: q.percent,
  previousClose: q.previous,
  marketState: q.session,
  dayHigh: q.high,
  dayLow: q.low,
  fiftyTwoWeekHigh: q.yearHigh,
  fiftyTwoWeekLow: q.yearLow,
});
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams,
    view = p.get('view'),
    symbol = p.get('symbol')?.trim().toUpperCase() || '',
    range = (p.get('range') || '1M') as Range;
  if ((symbol && !isTicker(symbol)) || !Object.hasOwn(ranges, range))
    return error('Choose a valid ticker and chart range.', 400);
  const tickers = (p.get('symbols') || p.get('watchlist') || '')
    .toUpperCase()
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (tickers.length > 60 || tickers.some((s) => !isTicker(s)))
    return error('Request up to 60 valid tickers.', 400);
  try {
    if (view === 'fx') {
      const feed = p.get('feed') || 'ecb';
      if (feed !== 'ecb' && feed !== 'world')
        return error('Choose a rate source.', 400);
      return Response.json(await exchangeBook(feed));
    }
    if (view === 'coins') {
      const page = Number(p.get('page') || 1);
      if (!Number.isInteger(page) || page < 1 || page > 1000)
        return error('Invalid page.', 400);
      return Response.json({
        items: await coins(page, (p.get('q') || '').trim().slice(0, 60)),
      });
    }
    if (view === 'options') {
      const offset = Number(p.get('offset') || 0),
        from = p.get('from') || '',
        to = p.get('to') || '';
      const validDate = (s: string) =>
        !s ||
        (/^\d{4}-\d{2}-\d{2}$/.test(s) &&
          new Date(s).toJSON()?.slice(0, 10) === s);
      if (
        !/^[A-Z][A-Z.\-]{0,9}$/.test(symbol) ||
        !Number.isInteger(offset) ||
        offset < 0 ||
        offset > 50000 ||
        !validDate(from) ||
        !validDate(to) ||
        (from && to && from > to)
      )
        return error('Choose a listed stock and valid expiry dates.', 400);
      return Response.json(await optionChain(symbol, offset, from, to));
    }
    if (view === 'institutions')
      return Response.json({
        items: await disclosures((p.get('q') || '').trim().slice(0, 90)),
      });
    if (view === 'overnight') return Response.json(await overnight());
    if (view === 'wire') return Response.json(await officialWire());
    if (view === 'reporting') {
      const region = p.get('region') || 'US';
      const query = (p.get('q') || 'stock market').trim().slice(0, 80);
      if (!query || !Object.hasOwn(editions, region))
        return error('Choose a topic and news region.', 400);
      return Response.json(await reporting(query, region as Edition));
    }
    if (view === 'sectors') {
      const region = p.get('region') || 'US';
      if (
        !Object.hasOwn(sectorMarkets, region) ||
        !['1M', '3M', '1Y'].includes(range)
      )
        return error('Choose a sector market and period.', 400);
      return Response.json(
        await sectorBoard(
          region as 'US' | 'India',
          range as '1M' | '3M' | '1Y',
        ),
      );
    }
    if (view === 'economy') {
      const country = p.get('country') || 'IND';
      if (!Object.hasOwn(countries, country))
        return error('Choose a supported economy.', 400);
      return Response.json(await economicBoard(country as Country));
    }
    if (view === 'close') {
      if (!Object.hasOwn(closeSeries, symbol))
        return error('No closing cross-check for this index.', 400);
      return Response.json(await closing(symbol as keyof typeof closeSeries));
    }
    if (view === 'search') {
      const query = (p.get('q') || '').trim().slice(0, 90);
      return Response.json({ items: query ? await lookup(query) : [] });
    }
    if (view === 'board') {
      const region = (p.get('region') || 'US') as Region;
      if (!Object.hasOwn(regions, region)) return error('Unknown market.', 400);
      const items = await quotes([...regions[region]]);
      if (!items.length)
        throw new MarketError('Prices could not be loaded. Try again.');
      return Response.json({
        items,
        missing: regions[region].filter(
          (s) => !items.some((q) => q.symbol === s),
        ),
      });
    }
    if (view === 'quotes')
      return Response.json({ items: await quotes(tickers) });
    if (view === 'movers') {
      const screen = (p.get('screen') || 'day_gainers') as Screen;
      if (!Object.hasOwn(screens, screen))
        return error('Unknown stock screen.', 400);
      return Response.json({ items: await movers(screen) });
    }
    if (view === 'calendar') {
      const day = p.get('date') || new Date().toISOString().slice(0, 10);
      const time = Date.parse(day);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        !Number.isFinite(time) ||
        new Date(time).toISOString().slice(0, 10) !== day
      )
        return error('Choose a valid calendar date.', 400);
      return Response.json(await calendar(day));
    }
    if (view === 'forecasts')
      return Response.json({ items: await forecasts() });
    if (view === 'news')
      return Response.json({
        items: await news((p.get('q') || 'stock market').slice(0, 80)),
      });
    if (view === 'instrument' || view === 'company') {
      if (!symbol) return error('Choose an instrument.', 400);
      return Response.json(
        view === 'instrument'
          ? await instrument(symbol, range)
          : await company(symbol, p.get('period') === 'quarterly'),
      );
    }
    if (view) return error('Unknown finance view.', 400);
    if (symbol) {
      const [q, ratios, headlines, ...history] = await Promise.all([
        quote(symbol),
        quoteRatios(symbol),
        news(symbol).catch(() => []),
        ...(['1D', '5D', '1M', '3M', '1Y'] as Range[]).map((r) =>
          instrument(symbol, r).catch(() => null),
        ),
      ]);
      return Response.json({
        quote: { ...legacy(q), ...ratios },
        news: headlines.map((n) => ({
          ...n,
          source: n.publisher,
          publishedDate: n.date,
        })),
        chartData: Object.fromEntries(
          history.flatMap((h) =>
            h
              ? [
                  [
                    h.range,
                    {
                      timestamps: h.bars.map((b) => b.time * 1000),
                      prices: h.bars.map((b) => b.close),
                    },
                  ],
                ]
              : [],
          ),
        ),
      });
    }
    const items = await quotes([...regions.US, ...sample, ...tickers]);
    const pick = (ids: readonly string[]) =>
      ids.flatMap((id) => items.filter((q) => q.symbol === id).map(legacy));
    return Response.json({
      indices: pick(regions.US),
      heatmap: pick(sample),
      watchlist: pick(tickers),
      updatedAt: new Date().toISOString(),
    });
  } catch (e) {
    return error(
      e instanceof MarketError
        ? e.message
        : 'Market data is temporarily unavailable. Please retry.',
      e instanceof MarketError ? e.status : 503,
    );
  }
}
