import type { EPSReport, Statement } from './market';

const metrics = [
  [
    'Income statement',
    'Revenue',
    'RevenueFromContractWithCustomerExcludingAssessedTax|Revenues|SalesRevenueNet',
    'TotalRevenue',
  ],
  ['Income statement', 'Gross profit', 'GrossProfit', 'GrossProfit'],
  [
    'Income statement',
    'Operating income',
    'OperatingIncomeLoss',
    'OperatingIncome',
  ],
  ['Income statement', 'Net income', 'NetIncomeLoss|ProfitLoss', 'NetIncome'],
  ['Income statement', 'Diluted EPS', 'EarningsPerShareDiluted', 'DilutedEPS'],
  ['Balance sheet', 'Total assets', 'Assets', 'TotalAssets'],
  ['Balance sheet', 'Current assets', 'AssetsCurrent', 'CurrentAssets'],
  [
    'Balance sheet',
    'Cash and equivalents',
    'CashAndCashEquivalentsAtCarryingValue',
    'CashAndCashEquivalents',
  ],
  [
    'Balance sheet',
    'Total liabilities',
    'Liabilities',
    'TotalLiabilitiesNetMinorityInterest',
  ],
  ['Balance sheet', 'Total equity', 'StockholdersEquity', 'StockholdersEquity'],
  [
    'Cash flow',
    'Operating cash flow',
    'NetCashProvidedByUsedInOperatingActivities',
    'OperatingCashFlow',
  ],
  [
    'Cash flow',
    'Investing cash flow',
    'NetCashProvidedByUsedInInvestingActivities',
    'InvestingCashFlow',
  ],
  [
    'Cash flow',
    'Financing cash flow',
    'NetCashProvidedByUsedInFinancingActivities',
    'FinancingCashFlow',
  ],
] as const;
type Value = { period: string; value: number; currency: string; date?: string };
type Series = Map<string, Value[]>;
export const yahooFields = metrics.map((m) => m[3]);
function display(value: Value, eps = false) {
  return (
    (eps ? value.value : value.value / 1e6).toLocaleString('en-US', {
      maximumFractionDigits: eps ? 4 : 2,
    }) +
    ' ' +
    value.currency
  );
}
function tables(series: Series): Statement[] {
  const result: Statement[] = [];
  for (const name of ['Income statement', 'Balance sheet', 'Cash flow']) {
    const fields = metrics.filter((m) => m[0] === name);
    const periods = [
      ...new Set(
        fields.flatMap((m) => (series.get(m[1]) || []).map((r) => r.period)),
      ),
    ]
      .sort()
      .reverse()
      .slice(0, 5);
    const rows = fields.flatMap((m) => {
      const values = series.get(m[1]);
      return values?.length
        ? [
            {
              label: m[1],
              values: periods.map((d) => {
                const value = values.find((r) => r.period === d);
                return value ? display(value, m[3] === 'DilutedEPS') : '—';
              }),
            },
          ]
        : [];
    });
    if (rows.length) result.push({ name, periods, rows });
  }
  return result;
}
function reports(series: Series): EPSReport[] {
  return (series.get('Diluted EPS') || [])
    .slice(0, 8)
    .map((r) => ({
      quarter: r.period,
      date: r.date || '—',
      actual: display(r, true),
      estimate: '—',
      surprise: '—',
    }));
}
export function fromFacts(doc: any, quarter: boolean) {
  const gaap = doc?.facts?.['us-gaap'] || {};
  function series(forQuarter: boolean) {
    const values: Series = new Map();
    for (const [group, label, tags] of metrics) {
      const periods = new Map<string, Value>();
      for (const tag of tags.split('|')) {
        const fact = gaap[tag];
        if (!fact) continue;
        for (const [unit, raw] of Object.entries(fact.units || {})) {
          if (!/^[A-Z]{3}(\/shares)?$/.test(unit) || !Array.isArray(raw))
            continue;
          for (const r of raw) {
            if (
              !r.end ||
              typeof r.val !== 'number' ||
              !/^10-[QK](\/A)?$/.test(r.form)
            )
              continue;
            const days = (Date.parse(r.end) - Date.parse(r.start)) / 86400000;
            if (group === 'Balance sheet') {
              if (!forQuarter && r.fp !== 'FY') continue;
            } else if (
              !Number.isFinite(days) ||
              (forQuarter ? days < 65 || days > 110 : days < 320 || days > 402)
            )
              continue;
            const old = periods.get(r.end);
            if (!old || String(r.filed) > String(old.date))
              periods.set(r.end, {
                period: r.end,
                value: r.val,
                currency: unit.split('/')[0],
                date: r.filed,
              });
          }
        }
      }
      values.set(
        label,
        [...periods.values()].sort((a, b) => b.period.localeCompare(a.period)),
      );
    }
    return values;
  }
  const values = series(quarter);
  return {
    statements: tables(values),
    reports: reports(quarter ? values : series(true)),
  };
}
export function fromYahooFacts(doc: any, quarter: boolean) {
  const series: Series = new Map();
  for (const [, label, , field] of metrics) {
    const name = (quarter ? 'quarterly' : 'annual') + field;
    const rows = doc?.timeseries?.result?.find(
      (r: any) => r.meta?.type?.[0] === name,
    )?.[name];
    if (!Array.isArray(rows)) continue;
    series.set(
      label,
      rows
        .flatMap((r: any) =>
          r?.asOfDate &&
          r.currencyCode &&
          typeof r.reportedValue?.raw === 'number'
            ? [
                {
                  period: r.asOfDate,
                  value: r.reportedValue.raw,
                  currency: r.currencyCode,
                },
              ]
            : [],
        )
        .sort((a: Value, b: Value) => b.period.localeCompare(a.period)),
    );
  }
  return {
    statements: tables(series),
    reports: quarter ? reports(series) : [],
  };
}
