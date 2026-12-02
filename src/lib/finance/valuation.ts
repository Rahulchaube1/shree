export function equityValue(
  cashFlow: number,
  shares: number,
  growth: number,
  discount: number,
  terminal: number,
  years: number,
) {
  if (
    ![cashFlow, shares, growth, discount, terminal, years].every(
      Number.isFinite,
    ) ||
    cashFlow <= 0 ||
    shares <= 0 ||
    growth <= -100 ||
    discount <= 0 ||
    terminal <= -100 ||
    discount <= terminal ||
    !Number.isInteger(years) ||
    years < 1 ||
    years > 30
  )
    return null;
  let cash = cashFlow,
    present = 0;
  for (let year = 1; year <= years; year++) {
    cash *= 1 + growth / 100;
    present += cash / (1 + discount / 100) ** year;
  }
  const terminalPV =
    (cash * (1 + terminal / 100)) /
    ((discount - terminal) / 100) /
    (1 + discount / 100) ** years;
  const total = present + terminalPV;
  return Number.isFinite(total)
    ? {
        perShare: total / shares,
        total,
        terminalShare: (terminalPV / total) * 100,
      }
    : null;
}
