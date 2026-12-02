'use client';
import { useMemo, useState } from 'react';
import { simulate } from '@/lib/finance/technicals';
import type { Instrument } from '@/lib/finance/market';
import { HistoryPlot } from './MoneyDesk';
export default function Strategy({ base }: { base: Instrument }) {
  const [fast, f] = useState('5'),
    [slow, s] = useState('20'),
    [fee, setFee] = useState('10');
  const result = useMemo(
    () =>
      fast.trim() && slow.trim() && fee.trim()
        ? simulate(base.bars, Number(fast), Number(slow), Number(fee))
        : null,
    [base, fast, slow, fee],
  );
  return (
    <details className="ft-study">
      <summary>Backtest a moving-average strategy</summary>
      <p className="f-caption">
        Hold {base.quote.symbol} while the fast average exceeds the slow
        average, otherwise hold cash. Signals use the previous close and execute
        at the next bar’s open. The final position closes at the last observed
        price.
      </p>
      <div className="ft-controls">
        {(
          [
            ['Fast bars', fast, f],
            ['Slow bars', slow, s],
            ['Fee per trade (bps)', fee, setFee],
          ] as const
        ).map(([key, v, set]) => (
          <label key={key}>
            {key}
            <input
              type="number"
              min={key.startsWith('Fee') ? '0' : '1'}
              value={v}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        ))}
      </div>
      {result ? (
        <>
          <div className="ft-metrics">
            {Object.entries({
              'Strategy return': result.returnPct,
              'Buy and hold': result.buyHold,
              'Max drawdown': result.drawdown,
              'Time invested': result.exposure,
            }).map(([name, value]) => (
              <div key={name}>
                <small>{name}</small>
                <strong>{value.toFixed(2)}%</strong>
              </div>
            ))}
          </div>
          <HistoryPlot
            label="Cumulative strategy return (%)"
            points={result.curve}
          />
          <p className="f-caption">
            {result.trades} entries · {result.start} to {result.end} · Price
            returns with fees on both sides. Excludes dividends, slippage, taxes
            and interest. Intraday ranges use intraday bars.
          </p>
          {!!result.triggers.length && (
            <details>
              <summary>Trade ledger</summary>
              <div className="ft-scroll ft-filings">
                <table>
                  <thead>
                    <tr>
                      <th>Bar date</th>
                      <th>Action</th>
                      <th>Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.triggers.map((r, i) => (
                      <tr key={i}>
                        <td>{r.day}</td>
                        <td>{r.side}</td>
                        <td>{r.price.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </>
      ) : (
        <p className="f-caption">
          Choose a longer date range or shorter windows. The fast window must be
          smaller than the slow window, with an opening price for every test
          bar.
        </p>
      )}
    </details>
  );
}
