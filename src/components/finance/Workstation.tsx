'use client';
import { useState } from 'react';
import { useMarketParam } from './useMarketParam';
import { useTheme } from 'next-themes';
const tools = {
  'Price chart': 'advanced-chart',
  'Stock screener': 'screener',
  'Stock heatmap': 'stock-heatmap',
  'ETF heatmap': 'etf-heatmap',
  'Crypto heatmap': 'crypto-coins-heatmap',
  'Forex matrix': 'forex-cross-rates',
  'Economic calendar': 'events',
  Technicals: 'technical-analysis',
  'Financial statements': 'financials',
  'Market news': 'timeline',
} as const;
type Tool = keyof typeof tools;
const presets: Record<string, string> = {
  'US equities': 'NASDAQ:AAPL',
  India: 'BSE:RELIANCE',
  Europe: 'XETR:SAP',
  Japan: 'TSE:7203',
  Brazil: 'BMFBOVESPA:PETR4',
  'South Africa': 'JSE:NPN',
  Australia: 'ASX:BHP',
  'Hong Kong': 'HKEX:700',
  'Foreign exchange': 'FX:EURUSD',
  Bitcoin: 'COINBASE:BTCUSD',
  'Oil futures': 'NYMEX:CL1!',
  'US 10-year yield': 'TVC:US10Y',
};
const markets: Record<string, [string, string | null]> = {
  America: ['america', 'SPX500'],
  India: ['india', 'SENSEX'],
  Germany: ['germany', 'DAX'],
  Brazil: ['brazil', 'IBOV'],
  Japan: ['japan', null],
  France: ['france', null],
  Australia: ['australia', 'ASX200'],
  Canada: ['canada', 'AllCA'],
  Spain: ['spain', 'IBEX35'],
  Indonesia: ['indonesia', 'AllID'],
  Chile: ['chile', 'AllCL'],
  'South Africa': ['rsa', null],
};
const chartType: Record<string, string> = {
  Candles: '1',
  Bars: '0',
  Line: '2',
  Area: '3',
  'Heikin-Ashi': '8',
  Baseline: '10',
};
function marketLink(tool: Tool, symbol: string) {
  const paths: Partial<Record<Tool, string>> = {
    'Stock screener': 'screener/',
    'Stock heatmap': 'heatmap/stock/',
    'ETF heatmap': 'heatmap/etf/',
    'Crypto heatmap': 'heatmap/crypto/',
    'Forex matrix': 'markets/currencies/',
    'Economic calendar': 'economic-calendar/',
    'Market news': 'news/',
  };
  return (
    'https://www.tradingview.com/' +
    (paths[tool] || 'chart/?symbol=' + encodeURIComponent(symbol))
  );
}
export default function Workstation() {
  const [tool, setTool] = useMarketParam<Tool>('tool', 'Price chart', (v) =>
      Object.hasOwn(tools, v),
    ),
    [symbol, setSymbol] = useMarketParam<string>('tv', 'NASDAQ:AAPL', (v) =>
      /^[A-Z0-9_.!/-]{1,25}:[A-Z0-9_.!/-]{1,45}$/.test(v),
    ),
    [draft, setDraft] = useState(symbol),
    [style, setStyle] = useMarketParam<string>('style', 'Candles', (v) =>
      Object.hasOwn(chartType, v),
    ),
    [market, setMarket] = useMarketParam<string>('venue', 'America', (v) =>
      Object.hasOwn(markets, v),
    ),
    [interval, setInterval] = useMarketParam<string>('interval', 'D', (v) =>
      ['1', '5', '60', 'D', 'W', 'M'].includes(v),
    );
  const marketOptions = Object.keys(markets).filter(
    (m) => tool !== 'Stock heatmap' || markets[m][1] !== null,
  );
  const heatmapUnavailable = tool === 'Stock heatmap' && !markets[market][1];
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'light' ? 'light' : 'dark',
    hasSymbol = ['Price chart', 'Technicals', 'Financial statements'].includes(
      tool,
    );
  const config: Record<string, unknown> = {
    width: '100%',
    height: '100%',
    locale: 'en',
    colorTheme: theme,
    isTransparent: false,
  };
  if (tool === 'Price chart')
    Object.assign(config, {
      autosize: true,
      symbol,
      interval,
      timezone: 'Etc/UTC',
      theme,
      style: chartType[style],
      allow_symbol_change: true,
      hide_side_toolbar: false,
      withdateranges: true,
      details: true,
      calendar: false,
      hotlist: false,
      save_image: true,
      studies: ['STD;RSI'],
      support_host: 'https://www.tradingview.com',
    });
  if (tool === 'Technicals')
    Object.assign(config, {
      symbol,
      interval: (
        {
          '1': '1m',
          '5': '5m',
          '60': '1h',
          D: '1D',
          W: '1W',
          M: '1M',
        } as Record<string, string>
      )[interval],
      showIntervalTabs: true,
      displayMode: 'single',
    });
  if (tool === 'Financial statements')
    Object.assign(config, {
      symbol,
      displayMode: 'regular',
      largeChartUrl: marketLink(tool, symbol),
    });
  if (tool === 'Stock screener')
    Object.assign(config, {
      market: markets[market][0],
      defaultColumn: 'overview',
      defaultScreen: 'most_capitalized',
      showToolbar: true,
    });
  if (tool === 'Stock heatmap')
    Object.assign(config, {
      dataSource: markets[market][1],
      grouping: 'sector',
      blockSize: 'market_cap_basic',
      blockColor: 'change',
      hasTopBar: true,
      hasSymbolTooltip: true,
      isDataSetEnabled: true,
      isZoomEnabled: true,
    });
  if (tool === 'ETF heatmap')
    Object.assign(config, {
      dataSource: 'AllUSEtf',
      blockSize: 'volume',
      blockColor: 'change',
      hasTopBar: true,
      isDataSetEnabled: true,
      isZoomEnabled: true,
    });
  if (tool === 'Crypto heatmap')
    Object.assign(config, {
      dataSource: 'Crypto',
      blockSize: 'market_cap_calc',
      blockColor: '24h_close_change|5',
      hasTopBar: true,
      isZoomEnabled: true,
    });
  if (tool === 'Forex matrix')
    Object.assign(config, {
      currencies: [
        'USD',
        'EUR',
        'JPY',
        'GBP',
        'CHF',
        'AUD',
        'CAD',
        'CNY',
        'INR',
      ],
    });
  if (tool === 'Economic calendar')
    Object.assign(config, { importanceFilter: '-1,0,1' });
  if (tool === 'Market news')
    Object.assign(config, { feedMode: 'all_symbols', displayMode: 'regular' });
  const dest = marketLink(tool, symbol);
  const url =
    'https://www.tradingview-widget.com/embed-widget/' +
    tools[tool] +
    '/?locale=en#' +
    encodeURIComponent(JSON.stringify(config));
  return (
    <section className="f-card ft-terminal">
      <h1>Trading workstation</h1>
      <div className="ft-controls">
        <label>
          Market tool
          <select
            value={tool}
            onChange={(e) => {
              const next = e.target.value as Tool;
              if (next === 'Stock heatmap' && !markets[market][1])
                setMarket('America');
              setTool(next);
            }}
          >
            {Object.keys(tools).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {hasSymbol && (
          <>
            <label>
              Instrument
              <select
                value={Object.values(presets).includes(symbol) ? symbol : ''}
                onChange={(e) => {
                  setSymbol(e.target.value);
                  setDraft(e.target.value);
                }}
              >
                <option disabled value="">
                  Custom instrument
                </option>
                {Object.entries(presets).map(([name, s]) => (
                  <option key={s} value={s}>
                    {name} · {s}
                  </option>
                ))}
              </select>
            </label>
            <form
              className="ft-inline"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  /^[A-Z0-9_.!/-]{1,25}:[A-Z0-9_.!/-]{1,45}$/i.test(
                    draft.trim(),
                  )
                )
                  setSymbol(draft.trim().toUpperCase());
              }}
            >
              <label>
                Exchange symbol
                <input
                  required
                  pattern={String.raw`[A-Za-z0-9_.!\/\-]{1,25}:[A-Za-z0-9_.!\/\-]{1,45}`}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="NASDAQ:AAPL"
                />
              </label>
              <button className="f-ghost">Open symbol</button>
            </form>
          </>
        )}
        {tool === 'Price chart' && (
          <label>
            Chart style
            <select value={style} onChange={(e) => setStyle(e.target.value)}>
              {Object.keys(chartType).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
        {['Price chart', 'Technicals'].includes(tool) && (
          <label>
            Interval
            <select
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
            >
              {Object.entries({
                '1': '1 minute',
                '5': '5 minutes',
                '60': '1 hour',
                D: '1 day',
                W: '1 week',
                M: '1 month',
              }).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {['Stock screener', 'Stock heatmap'].includes(tool) && (
          <label>
            Market
            <select
              aria-label="Market"
              value={heatmapUnavailable ? '' : market}
              onChange={(e) => setMarket(e.target.value)}
            >
              {heatmapUnavailable && (
                <option value="" disabled>
                  Choose a market
                </option>
              )}
              {marketOptions.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {heatmapUnavailable ? (
        <p className="f-notice">
          The public heatmap feed does not cover {market}. Choose a listed
          market or open the stock screener.
        </p>
      ) : (
        <iframe
          key={url}
          className="ft-tv"
          title={'TradingView ' + tool}
          src={url}
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
      <div className="ft-foot">
        <a href={dest} target="_blank" rel="noreferrer">
          Open {tool.toLowerCase()} on TradingView ↗
        </a>
        <a
          target="_blank"
          rel="noreferrer"
          href="https://www.tradingview.com/widget-docs/faq/data/"
        >
          Feed coverage and delays ↗
        </a>
      </div>
      <p className="f-caption">
        Prices update when the venue publishes a tick. Exchange permissions
        determine which symbols stream, show delayed prices, or open on
        TradingView.
      </p>
    </section>
  );
}
