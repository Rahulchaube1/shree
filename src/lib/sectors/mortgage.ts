export function monthlyPayment(
  principal: number,
  annualRate: number,
  years: number,
) {
  if (
    ![principal, annualRate, years].every(Number.isFinite) ||
    principal <= 0 ||
    years <= 0 ||
    annualRate < 0 ||
    years > 60 ||
    annualRate > 100
  )
    return null;
  const months = years * 12,
    rate = annualRate / 1200;
  return rate === 0
    ? principal / months
    : (principal * rate) / -Math.expm1(-months * Math.log1p(rate));
}

export function loanSummary(
  principal: number,
  annualRate: number,
  years: number,
) {
  const monthly = monthlyPayment(principal, annualRate, years);
  if (monthly === null) return null;
  const months = years * 12;
  const totalPaid = monthly * months;
  const totalInterest = Math.max(0, totalPaid - principal);
  return {
    monthly,
    totalPaid,
    totalInterest,
    interestRatio: principal > 0 ? (totalInterest / principal) * 100 : 0,
  };
}
