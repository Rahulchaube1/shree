'use client';

import { Calculator, Equal } from '@/components/brand/Icons';
import SourceReceipt from '../SourceReceipt';
import type { VerificationReceipt } from '@/lib/answerEvidence';

type CalculationWidgetProps = {
  expression: string;
  result: number;
  receipt?: VerificationReceipt;
};

const Calculation = ({
  expression,
  result,
  receipt,
}: CalculationWidgetProps) => {
  return (
    <div className="rounded-xl border border-light-200 dark:border-dark-200 bg-white dark:bg-[#303030] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-light-200 dark:border-dark-200 flex items-center gap-2 bg-light-secondary/60 dark:bg-[#100e0c]">
        <Calculator className="w-4 h-4 text-pplx-teal dark:text-pplx-cyan" />
        <span className="text-[12px] font-medium text-pplx-muted-light dark:text-pplx-muted-dark uppercase tracking-wider">
          Calculation
        </span>
      </div>
      <div className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <code className="text-[14px] text-pplx-muted-light dark:text-pplx-muted-dark font-mono break-all">
          {expression}
        </code>
        <div className="flex items-center gap-2 shrink-0">
          <Equal className="w-4 h-4 text-pplx-teal dark:text-pplx-cyan" />
          <span className="text-3xl font-semibold text-pplx-ink dark:text-pplx-offwhite font-mono tabular-nums">
            {typeof result === 'number'
              ? result.toLocaleString(undefined, {
                  maximumSignificantDigits: 17,
                })
              : String(result)}
          </span>
        </div>
      </div>
      {receipt && (
        <div className="px-4 pb-2">
          <SourceReceipt evidence={receipt} />
        </div>
      )}
    </div>
  );
};

export default Calculation;
