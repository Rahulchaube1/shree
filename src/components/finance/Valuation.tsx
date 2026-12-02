'use client';
import { useState } from 'react';
import { equityValue } from '@/lib/finance/valuation';
import type { Quote } from '@/lib/finance/market';
export default function Valuation({ quote }: { quote: Quote }) {
  const [cf, setCF] = useState(''),
    [shares, setShares] = useState(''),
    [growth, setGrowth] = useState('5'),
    [rate, setRate] = useState('10'),
    [term, setTerm] = useState('2'),
    [years, setYears] = useState('5');
  const inputs = [cf, shares, growth, rate, term, years],
    calculate = (r: number, g: number) =>
      inputs.every((s) => s.trim())
        ? equityValue(
            Number(cf),
            Number(shares),
            Number(growth),
            r,
            g,
            Number(years),
          )
        : null;
  const value = calculate(Number(rate), Number(term)),
    currency = quote.currency;
  return (
    <details className="ft-study">
      <summary>Estimate a value per share</summary>
      <p className="f-caption">
        Discount free cash flow to equity. Enter cash flow and shares in
        millions using the same reporting period and quote currency. Growth and
        discount rates are editable assumptions.
      </p>
      <div className="ft-controls">
        {(
          [
            ['Annual cash flow to equity · ' + currency + ' M', cf, setCF],
            ['Shares outstanding · M', shares, setShares],
            ['Cash flow growth %', growth, setGrowth],
            ['Cost of equity %', rate, setRate],
            ['Terminal growth %', term, setTerm],
            ['Forecast years', years, setYears],
          ] as const
        ).map(([label, v, set]) => (
          <label key={label}>
            {label}
            <input
              inputMode="decimal"
              type="number"
              step="any"
              value={v}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        ))}
      </div>
      {value ? (
        <>
          <div className="ft-metrics">
            <div>
              <small>Scenario value per share</small>
              <strong>
                {value.perShare.toFixed(2)} {currency}
              </strong>
            </div>
            <div>
              <small>Market price at {quote.asOf.slice(0, 10)}</small>
              <strong>
                {quote.price.toLocaleString()} {currency}
              </strong>
            </div>
            <div>
              <small>Terminal share of value</small>
              <strong>{value.terminalShare.toFixed(1)}%</strong>
            </div>
          </div>
          <div className="ft-scroll">
            <table>
              <caption>
                Value per share by cost of equity and terminal growth
              </caption>
              <thead>
                <tr>
                  <th>Cost of equity</th>
                  {[-1, 0, 1].map((d) => (
                    <th key={d}>Growth {Number(term) + d}%</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[-2, 0, 2].map((delta) => (
                  <tr key={delta}>
                    <th>{Number(rate) + delta}%</th>
                    {[-1, 0, 1].map((d) => (
                      <td key={d}>
                        {calculate(
                          Number(rate) + delta,
                          Number(term) + d,
                        )?.perShare.toFixed(2) ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="f-caption">
          Enter positive cash flow and shares, a forecast of 1–30 years, and a
          discount rate above terminal growth.
        </p>
      )}
    </details>
  );
}
