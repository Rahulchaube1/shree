'use client';
import { useState } from 'react';
import { Change, Source, when } from './FinancePanels';
import { endpoint, Load, useMarket } from './data';
import { price, screens, type Mover, type Screen } from '@/lib/finance/market';

export default function Screener({ onPick }: { onPick: (s: string) => void }) {
  const [screen, setScreen] = useState<Screen>('most_actives'),
    [text, setText] = useState(''),
    [minimum, setMinimum] = useState(''),
    [order, setOrder] = useState('rank');
  const state = useMarket<{ items: Mover[] }>(
    endpoint('movers', { screen }),
    120000,
  );
  const list = (state.data?.items || []).filter(
    (m) =>
      m.price >= Number(minimum || 0) &&
      (m.name + ' ' + m.symbol)
        .toLowerCase()
        .includes(text.trim().toLowerCase()),
  );
  const sorted =
    order === 'rank'
      ? list
      : [...list].sort((a, b) =>
          order === 'price'
            ? b.price - a.price
            : order === 'volume'
              ? (b.volume ?? -Infinity) - (a.volume ?? -Infinity)
              : order === 'change'
                ? (b.percent ?? -Infinity) - (a.percent ?? -Infinity)
                : a.symbol.localeCompare(b.symbol),
        );
  return (
    <section className="f-card f-wide">
      <div className="f-title-row">
        <h2>Stock screener</h2>
        <Source href="https://finance.yahoo.com/research-hub/screener/">
          Yahoo Finance
        </Source>
      </div>
      <p className="f-caption">
        Screen U.S.-listed stocks from the provider’s gainers, losers and
        activity rankings.
      </p>
      <div className="f-inline">
        <label>
          Universe
          <select
            value={screen}
            onChange={(e) => setScreen(e.target.value as Screen)}
          >
            {Object.entries(screens).map(([s, t]) => (
              <option key={s} value={s}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Company or ticker
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <label>
          Minimum price (USD)
          <input
            type="number"
            min="0"
            step="any"
            value={minimum}
            onChange={(e) => setMinimum(e.target.value)}
          />
        </label>
        <label>
          Sort by
          <select value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="rank">Provider rank</option>
            <option value="volume">Volume, high first</option>
            <option value="change">Day change, high first</option>
            <option value="price">Price, high first</option>
            <option value="name">Ticker A–Z</option>
          </select>
        </label>
      </div>
      <Load state={state}>stock screen</Load>
      {state.data && (
        <>
          <small>
            {sorted.length} of {state.data.items.length} listings
          </small>
          {sorted.length ? (
            <div className="f-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      'Listing',
                      'Price',
                      'Daily change',
                      'Volume',
                      'Reported',
                    ].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((m) => (
                    <tr key={m.symbol}>
                      <td>
                        <button
                          className="f-link"
                          onClick={() => onPick(m.symbol)}
                        >
                          {m.symbol}
                        </button>
                        <small>{m.name}</small>
                      </td>
                      <td>{price(m.price, m.currency)}</td>
                      <td>
                        <Change value={m.percent} />
                      </td>
                      <td>{price(m.volume, '', true)}</td>
                      <td>{when(m.asOf)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="f-empty">No listings match these filters.</p>
          )}
        </>
      )}
    </section>
  );
}
