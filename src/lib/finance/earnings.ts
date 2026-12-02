import 'server-only';
import { JSDOM } from 'jsdom';
import { MarketError } from './providers';
import { isTicker, type Earnings } from './market';
export type DayCalendar = {
  items: Earnings[];
  publisher: string;
  source: string;
};
export async function yahooCalendar(day: string): Promise<DayCalendar> {
  const url =
    'https://finance.yahoo.com/calendar/earnings?' +
    new URLSearchParams({ day, offset: '0', size: '100' });
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(6500),
    headers: {
      'User-Agent': 'Qknows Finance (https://qknow.everestqai.com)',
      Accept: 'text/html',
    },
  });
  if (!res.ok)
    throw new MarketError('The earnings calendar could not be reached.');
  const html = await res.text();
  const table = html
    .match(/<table\b[^>]*>[\s\S]*?<\/table>/gi)
    ?.find((t) => t.includes('data-testid-header="ticker"'));
  if (
    !table &&
    !/(no events|no earnings|no results|no data (?:available|for))/i.test(html)
  )
    throw new MarketError('No calendar data was returned.');
  const fragment = JSDOM.fragment(table || '');
  const items = [...fragment.querySelectorAll('tbody tr')].flatMap((row) => {
    const field = (name: string) =>
      row
        .querySelector('[data-testid-cell="' + name + '"]')
        ?.textContent?.trim() || '—';
    const symbol = field('ticker');
    if (!isTicker(symbol)) return [];
    const event = field('eventname');
    return [
      {
        symbol,
        name: field('companyshortname'),
        when:
          (
            {
              AMC: 'After close',
              BMO: 'Before open',
              TAS: 'Time unconfirmed',
              TNS: 'Time unconfirmed',
            } as Record<string, string>
          )[field('startdatetimetype')] || 'Time unconfirmed',
        quarter: event.match(/Q[1-4]\s+\d{4}/i)?.[0] || '—',
        estimate: field('epsestimate'),
        reported: field('epsactual'),
        lastEPS: '—',
        estimates: '—',
      },
    ];
  });
  return { items, publisher: 'Yahoo Finance', source: url };
}
export async function exchangeCalendar(day: string): Promise<DayCalendar> {
  const start = Date.parse(day) / 1000;
  const queries = [
    'earnings_release_next_date',
    'earnings_release_date',
  ] as const;
  const bySymbol = new Map<string, Earnings>();
  const results = await Promise.all(
    queries.map(async (field) => {
      const next = field === 'earnings_release_next_date';
      const res = await fetch('https://scanner.tradingview.com/america/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filter: [
            {
              left: field,
              operation: 'in_range',
              right: [start, start + 86399],
            },
          ],
          columns: [
            'name',
            'description',
            field,
            next
              ? 'earnings_per_share_forecast_next_fq'
              : 'earnings_per_share_forecast',
            'earnings_per_share_actual',
          ],
          range: [0, 1000],
        }),
        signal: AbortSignal.timeout(6500),
        cache: 'no-store',
      });
      if (!res.ok)
        throw new MarketError(
          'The earnings calendar is temporarily unavailable.',
        );
      const body = await res.json();
      if (!Array.isArray(body.data))
        throw new MarketError('Earnings data unavailable.');
      return body.data.flatMap((r: any) => {
        const [symbol, name, date, est, actual] = r.d || [];
        if (
          !symbol ||
          !isTicker(symbol) ||
          date < start ||
          date >= start + 86400
        )
          return [];
        return [
          {
            symbol,
            name: name || symbol,
            when: 'Time unconfirmed',
            quarter: '—',
            estimate: est == null ? '—' : String(est),
            reported: next || actual == null ? '—' : String(actual),
            lastEPS: '—',
            estimates: '—',
          },
        ];
      });
    }),
  );
  for (const list of results) for (const r of list) bySymbol.set(r.symbol, r);
  return {
    items: [...bySymbol.values()].sort((a, b) =>
      a.symbol.localeCompare(b.symbol),
    ),
    publisher: 'TradingView',
    source: 'https://www.tradingview.com/markets/stocks-usa/earnings/',
  };
}
