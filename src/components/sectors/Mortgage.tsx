'use client';
import { useState } from 'react';
import { loanSummary } from '@/lib/sectors/mortgage';

const usd = (n: number, digits = 0) =>
  n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: digits,
  });

export default function Mortgage({
  benchmark,
  years = 30,
}: {
  benchmark?: number;
  years?: number;
}) {
  const [price, setPrice] = useState('350000'),
    [downPct, setDownPct] = useState('20'),
    [rate, setRate] = useState<string | null>(null),
    [chosenTerm, setTerm] = useState<string | null>(null);
  const term = chosenTerm ?? String(years);
  const shown = rate ?? (benchmark === undefined ? '' : String(benchmark));
  const homePrice = Number(price);
  const downRatio = Math.max(0, Math.min(95, Number(downPct) || 0)) / 100;
  const principal = Number.isFinite(homePrice)
    ? Math.max(0, homePrice * (1 - downRatio))
    : NaN;
  const summary =
    shown.trim() && term.trim()
      ? loanSummary(principal, Number(shown), Number(term))
      : null;
  const altTerm = Number(term) === 15 ? 30 : 15;
  const altSummary =
    shown.trim() && summary
      ? loanSummary(principal, Number(shown), altTerm)
      : null;

  return (
    <section className="qs-estimator">
      <h3>Mortgage & amortization estimate</h3>
      <div className="qs-query">
        <label>
          Home price (USD)
          <input
            type="number"
            min="1"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <label>
          Down payment (%)
          <input
            type="number"
            min="0"
            max="95"
            step="1"
            value={downPct}
            onChange={(e) => setDownPct(e.target.value)}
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
        {summary
          ? `${usd(summary.monthly, 2)} / month`
          : 'Enter a price, rate and term.'}
      </output>
      {summary && (
        <dl className="qs-mortgage-stats">
          <div>
            <dt>Loan principal</dt>
            <dd>{usd(principal)}</dd>
          </div>
          <div>
            <dt>Total interest</dt>
            <dd>{usd(summary.totalInterest)}</dd>
          </div>
          <div>
            <dt>Total paid ({term}y)</dt>
            <dd>{usd(summary.totalPaid)}</dd>
          </div>
          {altSummary && (
            <div>
              <dt>{altTerm}-year comparison</dt>
              <dd>
                {usd(altSummary.monthly, 2)}/mo ·{' '}
                {altSummary.totalInterest < summary.totalInterest
                  ? `saves ${usd(summary.totalInterest - altSummary.totalInterest)} interest`
                  : `+${usd(altSummary.totalInterest - summary.totalInterest)} interest`}
              </dd>
            </div>
          )}
        </dl>
      )}
      <p>
        Monthly principal and interest on a fixed-rate loan. Property taxes,
        homeowners insurance, HOA and PMI are additional.
      </p>
      {rate !== null && benchmark !== undefined && (
        <button className="qs-action" onClick={() => setRate(null)}>
          Use reported benchmark
        </button>
      )}
    </section>
  );
}
