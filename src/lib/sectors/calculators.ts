export function calcHealthMetrics(
  weightKg: number,
  heightCm: number,
  glucoseMgDl: number,
) {
  if (weightKg <= 0 || heightCm <= 0) return null;
  const m = heightCm / 100;
  const bmi = weightKg / (m * m);
  const category =
    bmi < 18.5
      ? 'Underweight'
      : bmi < 25
        ? 'Healthy range'
        : bmi < 30
          ? 'Overweight'
          : 'Obesity range';
  const glucoseMmol = glucoseMgDl > 0 ? glucoseMgDl / 18.0182 : null;
  return { bmi, category, glucoseMmol };
}

export function calcAiInfra(
  paramsB: number,
  bits: number,
  monthlyTokensM: number,
  pricePer1M: number,
) {
  if (paramsB <= 0 || bits <= 0) return null;
  const weightsGb = (paramsB * bits) / 8;
  const recommendedVramGb = weightsGb * 1.25;
  const monthlyApiUsd = Math.max(0, monthlyTokensM) * Math.max(0, pricePer1M);
  return { weightsGb, recommendedVramGb, monthlyApiUsd };
}

export function calcScienceScale(au: number, magA: number, magB: number) {
  const km = au > 0 ? au * 149597870.7 : 0;
  const lunarDistances = km / 384400;
  const lightMinutes = km / (299792.458 * 60);
  const quakeEnergyRatio = Math.pow(10, 1.5 * Math.abs(magB - magA));
  return { km, lunarDistances, lightMinutes, quakeEnergyRatio };
}

export function calcEducationRoi(
  gpa4: number,
  tuitionUsd: number,
  annualSalaryLiftUsd: number,
) {
  const clamped = Math.max(0, Math.min(4, gpa4));
  const cgpa10 = clamped * 2.5;
  const percentage = clamped * 25;
  const paybackYears =
    annualSalaryLiftUsd > 0 && tuitionUsd >= 0
      ? tuitionUsd / annualSalaryLiftUsd
      : null;
  return { cgpa10, percentage, paybackYears };
}

export function calcLegalDeadline(
  startIso: string,
  days: number,
  businessOnly: boolean,
) {
  const ts = Date.parse(startIso + 'T00:00:00Z');
  if (!Number.isFinite(ts) || !Number.isFinite(days) || days < 0 || days > 3650)
    return null;
  const d = new Date(ts);
  if (!businessOnly) {
    d.setUTCDate(d.getUTCDate() + Math.round(days));
  } else {
    let added = 0;
    const target = Math.round(days);
    while (added < target) {
      d.setUTCDate(d.getUTCDate() + 1);
      const day = d.getUTCDay();
      if (day !== 0 && day !== 6) added++;
    }
  }
  return {
    deadline: d.toISOString().slice(0, 10),
    weekday: d.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }),
  };
}

export function calcStartupUnitEcon(
  mrr: number,
  grossMarginPct: number,
  monthlyChurnPct: number,
  cac: number,
  cash: number,
  monthlyBurn: number,
) {
  const arr = Math.max(0, mrr) * 12;
  const arpuMargin = Math.max(0, grossMarginPct) / 100;
  const churn = Math.max(0.1, monthlyChurnPct) / 100;
  const ltv = (Math.max(0, mrr) * arpuMargin) / churn;
  const ltvToCac = cac > 0 ? ltv / cac : null;
  const runwayMonths = monthlyBurn > 0 ? cash / monthlyBurn : null;
  return { arr, ltv, ltvToCac, runwayMonths };
}

export function calcEconomicsReal(
  amount: number,
  nominalRatePct: number,
  inflationPct: number,
  years: number,
) {
  if (years <= 0 || amount <= 0) return null;
  const realRate =
    ((1 + nominalRatePct / 100) / (1 + inflationPct / 100) - 1) * 100;
  const realValue = amount * Math.pow(1 + realRate / 100, years);
  const purchasingPower = amount / Math.pow(1 + inflationPct / 100, years);
  return { realRate, realValue, purchasingPower };
}

export function calcUnitPriceCompare(
  priceA: number,
  qtyA: number,
  priceB: number,
  qtyB: number,
) {
  if (priceA <= 0 || qtyA <= 0 || priceB <= 0 || qtyB <= 0) return null;
  const unitA = priceA / qtyA;
  const unitB = priceB / qtyB;
  const winner = Math.abs(unitA - unitB) < 1e-9 ? 'Tie' : unitA < unitB ? 'Option A' : 'Option B';
  const savingsPct =
    (Math.abs(unitA - unitB) / Math.max(unitA, unitB)) * 100;
  return { unitA, unitB, winner, savingsPct };
}

export function calcSportsElo(
  ratingA: number,
  ratingB: number,
  played: number,
  points: number,
  seasonGames: number,
) {
  const expectedWin = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  const winDelta = Math.round(32 * (1 - expectedWin));
  const lossDelta = Math.round(32 * (0 - expectedWin));
  const ppg = played > 0 ? points / played : 0;
  const projectedPoints = played > 0 ? ppg * seasonGames : 0;
  return { expectedWinPct: expectedWin * 100, winDelta, lossDelta, ppg, projectedPoints };
}

export function calcWeatherComfort(tempC: number, humidityPct: number, windKmh: number) {
  const rh = Math.max(1, Math.min(100, humidityPct));
  const a = 17.625,
    b = 243.04;
  const alpha = Math.log(rh / 100) + (a * tempC) / (b + tempC);
  const dewPointC = (b * alpha) / (a - alpha);

  let feelsLikeC = tempC;
  let mode = 'Ambient';
  if (tempC >= 27 && rh >= 40) {
    const tF = (tempC * 9) / 5 + 32;
    const hiF =
      -42.379 +
      2.04901523 * tF +
      10.14333127 * rh -
      0.22475541 * tF * rh -
      0.00683783 * tF * tF -
      0.05481717 * rh * rh +
      0.00122874 * tF * tF * rh +
      0.00085282 * tF * rh * rh -
      0.00000199 * tF * tF * rh * rh;
    feelsLikeC = ((hiF - 32) * 5) / 9;
    mode = 'Heat index';
  } else if (tempC <= 10 && windKmh >= 4.8) {
    feelsLikeC =
      13.12 +
      0.6215 * tempC -
      11.37 * Math.pow(windKmh, 0.16) +
      0.3965 * tempC * Math.pow(windKmh, 0.16);
    mode = 'Wind chill';
  }
  return { dewPointC, feelsLikeC, mode };
}

export function calcCarbonFootprint(
  monthlyKwh: number,
  monthlyDriveKm: number,
  annualFlightHours: number,
) {
  const elecKg = Math.max(0, monthlyKwh) * 12 * 0.41;
  const driveKg = Math.max(0, monthlyDriveKm) * 12 * 0.192;
  const flightKg = Math.max(0, annualFlightHours) * 250;
  const totalKg = elecKg + driveKg + flightKg;
  const treesEquivalent = totalKg / 21;
  return { elecKg, driveKg, flightKg, totalKg, treesEquivalent };
}

export function calcAgroIrrigation(
  et0Mm: number,
  kc: number,
  rainMm: number,
  hectares: number,
) {
  if (et0Mm < 0 || kc <= 0 || hectares <= 0) return null;
  const cropNeedMm = et0Mm * kc;
  const netIrrigationMm = Math.max(0, cropNeedMm - Math.max(0, rainMm));
  const cubicMetersPerDay = netIrrigationMm * hectares * 10;
  return { cropNeedMm, netIrrigationMm, cubicMetersPerDay };
}

export function calcEnergySolar(
  kwhDaily: number,
  gridGCo2PerKwh: number,
  solarKw: number,
  electricityPrice: number,
) {
  const annualKwh = Math.max(0, kwhDaily) * 365;
  const annualCo2Kg = (annualKwh * Math.max(0, gridGCo2PerKwh)) / 1000;
  const solarAnnualKwh = Math.max(0, solarKw) * 1350;
  const annualSavingsUsd = solarAnnualKwh * Math.max(0, electricityPrice);
  const estInstallCost = Math.max(0, solarKw) * 2200;
  const paybackYears = annualSavingsUsd > 0 ? estInstallCost / annualSavingsUsd : null;
  return { annualKwh, annualCo2Kg, solarAnnualKwh, annualSavingsUsd, paybackYears };
}

export function calcEvVsPetrol(
  annualKm: number,
  evKwhPer100: number,
  elecPricePerKwh: number,
  petrolLPer100: number,
  petrolPricePerL: number,
  batteryKwh: number,
  chargerKw: number,
) {
  const evCostPer100 = evKwhPer100 * elecPricePerKwh;
  const iceCostPer100 = petrolLPer100 * petrolPricePerL;
  const annualSavings = ((iceCostPer100 - evCostPer100) * annualKm) / 100;
  const charge10to80Hrs = chargerKw > 0 ? (batteryKwh * 0.7) / (chargerKw * 0.9) : null;
  return { evCostPer100, iceCostPer100, annualSavings, fiveYearSavings: annualSavings * 5, charge10to80Hrs };
}

export function calcOrbitalMechanics(altitudeKm: number) {
  if (altitudeKm < 100 || altitudeKm > 1000000) return null;
  const GM = 398600.4418;
  const Re = 6371;
  const r = Re + altitudeKm;
  const orbitalSpeedKmS = Math.sqrt(GM / r);
  const escapeSpeedKmS = Math.sqrt((2 * GM) / r);
  const periodMin = (2 * Math.PI * Math.sqrt(Math.pow(r, 3) / GM)) / 60;
  return { orbitalSpeedKmS, escapeSpeedKmS, periodMin };
}

export function calcCidrSubnet(cidr: string) {
  const m = cidr.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!m) return null;
  const octets = m.slice(1, 5).map(Number);
  const prefix = Number(m[5]);
  if (octets.some((o) => o < 0 || o > 255) || prefix < 0 || prefix > 32) return null;
  const ip =
    (((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0);
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const totalAddresses = Math.pow(2, 32 - prefix);
  const usableHosts = prefix >= 31 ? totalAddresses : Math.max(0, totalAddresses - 2);
  const toStr = (n: number) =>
    [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  return {
    network: toStr(network),
    broadcast: toStr(broadcast),
    mask: toStr(mask),
    totalAddresses,
    usableHosts,
  };
}

export function calcSampleSize(
  confidence: '90' | '95' | '99',
  marginPct: number,
  population: number,
) {
  if (marginPct <= 0 || marginPct >= 50) return null;
  const z = confidence === '99' ? 2.576 : confidence === '90' ? 1.645 : 1.96;
  const e = marginPct / 100;
  const n0 = (z * z * 0.25) / (e * e);
  const n =
    population > 0 ? n0 / (1 + (n0 - 1) / population) : n0;
  return Math.ceil(n);
}

export function calcFoodMacros(
  proteinG: number,
  carbsG: number,
  fatG: number,
  baseServings: number,
  targetServings: number,
) {
  const pCal = Math.max(0, proteinG) * 4;
  const cCal = Math.max(0, carbsG) * 4;
  const fCal = Math.max(0, fatG) * 9;
  const totalKcal = pCal + cCal + fCal;
  const scaleFactor = baseServings > 0 && targetServings > 0 ? targetServings / baseServings : 1;
  return {
    totalKcal,
    proteinPct: totalKcal > 0 ? (pCal / totalKcal) * 100 : 0,
    carbsPct: totalKcal > 0 ? (cCal / totalKcal) * 100 : 0,
    fatPct: totalKcal > 0 ? (fCal / totalKcal) * 100 : 0,
    scaleFactor,
  };
}

export function calcTotalComp(
  base: number,
  bonusPct: number,
  annualEquity: number,
  taxPct: number,
  weeklyHours: number,
) {
  const totalGross = Math.max(0, base) * (1 + Math.max(0, bonusPct) / 100) + Math.max(0, annualEquity);
  const netAnnual = totalGross * (1 - Math.max(0, Math.min(70, taxPct)) / 100);
  const netMonthly = netAnnual / 12;
  const effectiveHourly = weeklyHours > 0 ? totalGross / (weeklyHours * 50) : 0;
  return { totalGross, netAnnual, netMonthly, effectiveHourly };
}
