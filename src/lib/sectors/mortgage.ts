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
