'use client';
import { useState } from 'react';
import { monthlyPayment } from '@/lib/sectors/mortgage';
export default function Mortgage({
  benchmark,
  years = 30,
}: {
  benchmark?: number;
  years?: number;
}) {
  const [amount, setAmount] = useState('250000'),
    [rate, setRate] = useState<string | null>(null),
    [chosenTerm, setTerm] = useState<string | null>(null);
  const term = chosenTerm ?? String(years);
  const shown = rate ?? (benchmark === undefined ? '' : String(benchmark)),
    payment =
      shown.trim() && term.trim()
        ? monthlyPayment(Number(amount), Number(shown), Number(term))
        : null;
  return (
    <section className="qs-estimator">
      <h3>Mortgage payment estimate</h3>
      <div className="qs-query">
        <label>
          Loan amount (USD)
          <input
            type="number"
            min="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label>
          Annual rate (%)
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={shown}
            onChange={(e) => setRate(e.target.value)}
          />
        </label>
        <label>
          Term (years)
          <input
            type="number"
            min="1"
            max="60"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
      </div>
      <output aria-live="polite">
        {typeof payment === 'number'
          ? payment.toLocaleString('en-US', {
              style: 'currency',
              currency: 'USD',
              maximumFractionDigits: 2,
            }) + ' / month'
          : 'Enter an amount, rate and term.'}
      </output>
      <p>
        Monthly principal and interest on a fixed-rate loan. Taxes, insurance
        and fees are additional.
      </p>
      {rate !== null && benchmark !== undefined && (
        <button className="qs-action" onClick={() => setRate(null)}>
          Use reported benchmark
        </button>
      )}
    </section>
  );
}
