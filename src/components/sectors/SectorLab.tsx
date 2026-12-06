'use client';
import { useState } from 'react';
import {
  calcAgroIrrigation,
  calcAiInfra,
  calcCarbonFootprint,
  calcCidrSubnet,
  calcEconomicsReal,
  calcEducationRoi,
  calcEnergySolar,
  calcEvVsPetrol,
  calcFoodMacros,
  calcHealthMetrics,
  calcLegalDeadline,
  calcOrbitalMechanics,
  calcSampleSize,
  calcScienceScale,
  calcSportsElo,
  calcStartupUnitEcon,
  calcTotalComp,
  calcUnitPriceCompare,
  calcWeatherComfort,
} from '@/lib/sectors/calculators';

const fmt = (n: number, d = 2) =>
  n.toLocaleString('en-US', { maximumFractionDigits: d });

function LabFrame({
  kicker,
  title,
  note,
  children,
}: {
  kicker: string;
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <section className="qs-lab" aria-label={title}>
      <div className="qs-lab-head">
        <span className="qs-kicker">{kicker}</span>
        <h3>{title}</h3>
        <p className="qs-muted">{note}</p>
      </div>
      {children}
    </section>
  );
}

function HealthLab() {
  const [weight, setWeight] = useState('72'),
    [height, setHeight] = useState('175'),
    [glucose, setGlucose] = useState('95');
  const res = calcHealthMetrics(Number(weight), Number(height), Number(glucose));
  return (
    <LabFrame
      kicker="Interactive clinical tool"
      title="BMI & blood glucose unit converter"
      note="Convert fasting blood glucose between US (mg/dL) and international (mmol/L) units and check BMI."
    >
      <div className="qs-query">
        <label>
          Weight (kg)
          <input type="number" min="1" value={weight} onChange={(e) => setWeight(e.target.value)} />
        </label>
        <label>
          Height (cm)
          <input type="number" min="50" value={height} onChange={(e) => setHeight(e.target.value)} />
        </label>
        <label>
          Blood glucose (mg/dL)
          <input type="number" min="20" value={glucose} onChange={(e) => setGlucose(e.target.value)} />
        </label>
      </div>
      {res && (
        <dl className="qs-lab-stats">
          <div><dt>BMI</dt><dd>{fmt(res.bmi, 1)} kg/m² ({res.category})</dd></div>
          {res.glucoseMmol !== null && (
            <div><dt>Glucose (SI)</dt><dd>{fmt(res.glucoseMmol, 2)} mmol/L</dd></div>
          )}
        </dl>
      )}
    </LabFrame>
  );
}

function TechnologyLab() {
  const [params, setParams] = useState('70'),
    [bits, setBits] = useState('4'),
    [tokens, setTokens] = useState('50'),
    [price, setPrice] = useState('1.5');
  const res = calcAiInfra(Number(params), Number(bits), Number(tokens), Number(price));
  return (
    <LabFrame
      kicker="Interactive AI & infra tool"
      title="LLM GPU VRAM & monthly API cost estimator"
      note="Estimate self-hosted GPU memory footprint by quantization precision alongside monthly token spend."
    >
      <div className="qs-query">
        <label>
          Model size (B params)
          <input type="number" min="1" value={params} onChange={(e) => setParams(e.target.value)} />
        </label>
        <label>
          Precision
          <select value={bits} onChange={(e) => setBits(e.target.value)}>
            <option value="16">FP16 / BF16 (16-bit)</option>
            <option value="8">INT8 / FP8 (8-bit)</option>
            <option value="4">INT4 / Q4 (4-bit)</option>
          </select>
        </label>
        <label>
          Monthly volume (M tokens)
          <input type="number" min="0" value={tokens} onChange={(e) => setTokens(e.target.value)} />
        </label>
        <label>
          Blended price ($/1M tok)
          <input type="number" min="0" step="0.1" value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
      </div>
      {res && (
        <dl className="qs-lab-stats">
          <div><dt>Raw weights size</dt><dd>{fmt(res.weightsGb, 1)} GB</dd></div>
          <div><dt>Recommended VRAM (+KV)</dt><dd>{fmt(res.recommendedVramGb, 1)} GB</dd></div>
          <div><dt>Monthly API spend</dt><dd>${fmt(res.monthlyApiUsd, 2)} / mo</dd></div>
        </dl>
      )}
    </LabFrame>
  );
}

function ScienceLab() {
  const [au, setAu] = useState('0.02'),
    [magA, setMagA] = useState('4.5'),
    [magB, setMagB] = useState('6.5');
  const res = calcScienceScale(Number(au), Number(magA), Number(magB));
  return (
    <LabFrame
      kicker="Interactive scientific converter"
      title="Astronomical AU distance & seismic energy scale"
      note="Convert NASA CNEOS miss distances (AU) into lunar distances and compare USGS earthquake energy release."
    >
      <div className="qs-query">
        <label>
          Distance (AU)
          <input type="number" min="0" step="0.005" value={au} onChange={(e) => setAu(e.target.value)} />
        </label>
        <label>
          Quake magnitude A
          <input type="number" min="1" max="10" step="0.1" value={magA} onChange={(e) => setMagA(e.target.value)} />
        </label>
        <label>
          Quake magnitude B
          <input type="number" min="1" max="10" step="0.1" value={magB} onChange={(e) => setMagB(e.target.value)} />
        </label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Distance (km)</dt><dd>{fmt(res.km, 0)} km</dd></div>
        <div><dt>Lunar distances (LD)</dt><dd>{fmt(res.lunarDistances, 2)} LD</dd></div>
        <div><dt>Light travel time</dt><dd>{fmt(res.lightMinutes, 2)} min</dd></div>
        <div><dt>Seismic energy ratio</dt><dd>{fmt(res.quakeEnergyRatio, 1)}× energy</dd></div>
      </dl>
    </LabFrame>
  );
}

function EducationLab() {
  const [gpa, setGpa] = useState('3.6'),
    [tuition, setTuition] = useState('40000'),
    [lift, setLift] = useState('12000');
  const res = calcEducationRoi(Number(gpa), Number(tuition), Number(lift));
  return (
    <LabFrame
      kicker="Interactive education planner"
      title="GPA / CGPA scale converter & degree payback estimator"
      note="Translate 4.0 GPA into 10-point CGPA / percentage equivalents and estimate tuition payback years."
    >
      <div className="qs-query">
        <label>
          GPA (4.0 scale)
          <input type="number" min="0" max="4" step="0.05" value={gpa} onChange={(e) => setGpa(e.target.value)} />
        </label>
        <label>
          Total program cost (USD)
          <input type="number" min="0" value={tuition} onChange={(e) => setTuition(e.target.value)} />
        </label>
        <label>
          Expected annual salary lift
          <input type="number" min="0" value={lift} onChange={(e) => setLift(e.target.value)} />
        </label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>10-point CGPA</dt><dd>{fmt(res.cgpa10, 2)} / 10</dd></div>
        <div><dt>Equivalent percentage</dt><dd>{fmt(res.percentage, 1)}%</dd></div>
        <div>
          <dt>Tuition payback</dt>
          <dd>{res.paybackYears !== null ? `${fmt(res.paybackYears, 1)} years` : '—'}</dd>
        </div>
      </dl>
    </LabFrame>
  );
}

function LegalLab() {
  const [start, setStart] = useState(() => new Date().toISOString().slice(0, 10)),
    [days, setDays] = useState('30'),
    [biz, setBiz] = useState('business');
  const res = calcLegalDeadline(start, Number(days), biz === 'business');
  return (
    <LabFrame
      kicker="Interactive legal utility"
      title="Statutory & filing deadline calculator"
      note="Count calendar days or business days (excluding weekends) from a filing or notice date. Verify court holidays locally."
    >
      <div className="qs-query">
        <label>
          Notice / filing date
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label>
          Period (days)
          <input type="number" min="1" max="3650" value={days} onChange={(e) => setDays(e.target.value)} />
        </label>
        <label>
          Counting rule
          <select value={biz} onChange={(e) => setBiz(e.target.value)}>
            <option value="business">Business days (Mon–Fri)</option>
            <option value="calendar">Calendar days</option>
          </select>
        </label>
      </div>
      {res && (
        <dl className="qs-lab-stats">
          <div><dt>Calculated deadline</dt><dd>{res.deadline}</dd></div>
          <div><dt>Day of week</dt><dd>{res.weekday}</dd></div>
        </dl>
      )}
    </LabFrame>
  );
}

function BusinessLab() {
  const [mrr, setMrr] = useState('50000'),
    [margin, setMargin] = useState('80'),
    [churn, setChurn] = useState('2.5'),
    [cac, setCac] = useState('12000'),
    [cash, setCash] = useState('1200000'),
    [burn, setBurn] = useState('65000');
  const res = calcStartupUnitEcon(
    Number(mrr),
    Number(margin),
    Number(churn),
    Number(cac),
    Number(cash),
    Number(burn),
  );
  return (
    <LabFrame
      kicker="Interactive finance & SaaS lab"
      title="Unit economics, LTV:CAC & cash runway analyzer"
      note="Stress-test ARR, customer lifetime value, LTV:CAC efficiency and remaining cash runway months."
    >
      <div className="qs-query">
        <label>MRR ($)<input type="number" min="0" value={mrr} onChange={(e) => setMrr(e.target.value)} /></label>
        <label>Gross margin (%)<input type="number" min="1" max="100" value={margin} onChange={(e) => setMargin(e.target.value)} /></label>
        <label>Monthly churn (%)<input type="number" min="0.1" step="0.1" value={churn} onChange={(e) => setChurn(e.target.value)} /></label>
        <label>Blended CAC ($)<input type="number" min="1" value={cac} onChange={(e) => setCac(e.target.value)} /></label>
        <label>Cash on hand ($)<input type="number" min="0" value={cash} onChange={(e) => setCash(e.target.value)} /></label>
        <label>Monthly net burn ($)<input type="number" min="0" value={burn} onChange={(e) => setBurn(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Annualized ARR</dt><dd>${fmt(res.arr, 0)}</dd></div>
        <div><dt>LTV:CAC ratio</dt><dd>{res.ltvToCac !== null ? `${fmt(res.ltvToCac, 1)}×` : '—'}</dd></div>
        <div><dt>Cash runway</dt><dd>{res.runwayMonths !== null ? `${fmt(res.runwayMonths, 1)} months` : 'Cash-flow positive'}</dd></div>
      </dl>
    </LabFrame>
  );
}

function EconomicsLab() {
  const [amt, setAmt] = useState('10000'),
    [nom, setNom] = useState('4.5'),
    [inf, setInf] = useState('2.8'),
    [yrs, setYrs] = useState('10');
  const res = calcEconomicsReal(Number(amt), Number(nom), Number(inf), Number(yrs));
  return (
    <LabFrame
      kicker="Interactive macro calculator"
      title="Fisher real return & inflation purchasing-power lab"
      note="Calculate exact inflation-adjusted real yield using (1+r)/(1+π)−1 and cash purchasing power erosion."
    >
      <div className="qs-query">
        <label>Amount ($)<input type="number" min="1" value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
        <label>Nominal yield (%)<input type="number" step="0.1" value={nom} onChange={(e) => setNom(e.target.value)} /></label>
        <label>Annual inflation (%)<input type="number" step="0.1" value={inf} onChange={(e) => setInf(e.target.value)} /></label>
        <label>Horizon (years)<input type="number" min="1" max="60" value={yrs} onChange={(e) => setYrs(e.target.value)} /></label>
      </div>
      {res && (
        <dl className="qs-lab-stats">
          <div><dt>Exact Fisher real yield</dt><dd>{res.realRate > 0 ? '+' : ''}{fmt(res.realRate, 2)}%</dd></div>
          <div><dt>Real invested value</dt><dd>${fmt(res.realValue, 0)}</dd></div>
          <div><dt>Uninvested cash value</dt><dd>${fmt(res.purchasingPower, 0)}</dd></div>
        </dl>
      )}
    </LabFrame>
  );
}

function NewsLab() {
  const checks = [
    'Primary document, study or agency filing is directly linked',
    'Named reporter / newsroom with accountable editorial masthead',
    'Corroborated by at least two independent reporting outlets',
    'Exact date, location and original footage context verified',
    'Numbers or charts show clear units, axes and sample period',
    'No sensationalized headline contradicting the body text',
  ];
  const [checked, setChecked] = useState<boolean[]>([true, true, false, false, false, false]);
  const score = checked.filter(Boolean).length;
  const verdict =
    score >= 5 ? 'Strong evidence basis' : score >= 3 ? 'Partial — corroborate further' : 'Low verification — check primary sources';
  return (
    <LabFrame
      kicker="Interactive verification tool"
      title="6-point lateral reading & claim audit scorecard"
      note="Audit any breaking claim or viral post before citing or sharing it."
    >
      <div className="qs-audit-grid">
        {checks.map((label, i) => (
          <label key={label} className="qs-audit-item">
            <input
              type="checkbox"
              checked={checked[i]}
              onChange={(e) =>
                setChecked((prev) => prev.map((v, idx) => (idx === i ? e.target.checked : v)))
              }
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Verification score</dt><dd>{score} / 6</dd></div>
        <div><dt>Assessment</dt><dd>{verdict}</dd></div>
      </dl>
    </LabFrame>
  );
}

function TravelLab() {
  const [days, setDays] = useState('7'),
    [people, setPeople] = useState('2'),
    [flight, setFlight] = useState('650'),
    [hotel, setHotel] = useState('140'),
    [daily, setDaily] = useState('75'),
    [fx, setFx] = useState('84');
  const totalHome =
    Number(flight) * Number(people) +
    Number(hotel) * Math.max(0, Number(days) - 1) +
    Number(daily) * Number(days) * Number(people);
  const perPerson = Number(people) > 0 ? totalHome / Number(people) : 0;
  return (
    <LabFrame
      kicker="Interactive trip planner"
      title="Multi-currency trip budget estimator"
      note="Model flights, lodging, daily meals/transit and local currency conversion in one view."
    >
      <div className="qs-query">
        <label>Days<input type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} /></label>
        <label>Travellers<input type="number" min="1" value={people} onChange={(e) => setPeople(e.target.value)} /></label>
        <label>Flight / person<input type="number" min="0" value={flight} onChange={(e) => setFlight(e.target.value)} /></label>
        <label>Hotel / night<input type="number" min="0" value={hotel} onChange={(e) => setHotel(e.target.value)} /></label>
        <label>Daily spend / person<input type="number" min="0" value={daily} onChange={(e) => setDaily(e.target.value)} /></label>
        <label>FX rate (local / 1 home)<input type="number" min="0.01" step="0.1" value={fx} onChange={(e) => setFx(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Total (home currency)</dt><dd>{fmt(totalHome, 0)}</dd></div>
        <div><dt>Per traveller</dt><dd>{fmt(perPerson, 0)}</dd></div>
        <div><dt>Total (local currency)</dt><dd>{fmt(totalHome * (Number(fx) || 1), 0)}</dd></div>
      </dl>
    </LabFrame>
  );
}

function ShoppingLab() {
  const [pA, setPA] = useState('8.49'),
    [qA, setQA] = useState('450'),
    [pB, setPB] = useState('11.99'),
    [qB, setQB] = useState('750');
  const res = calcUnitPriceCompare(Number(pA), Number(qA), Number(pB), Number(qB));
  return (
    <LabFrame
      kicker="Interactive consumer tool"
      title="Shrinkflation & true unit-price comparator"
      note="Compare two pack sizes (grams, ml, or count) to spot hidden shrinkflation instantly."
    >
      <div className="qs-query">
        <label>Option A price<input type="number" min="0.01" step="0.01" value={pA} onChange={(e) => setPA(e.target.value)} /></label>
        <label>Option A size (g/ml/ct)<input type="number" min="1" value={qA} onChange={(e) => setQA(e.target.value)} /></label>
        <label>Option B price<input type="number" min="0.01" step="0.01" value={pB} onChange={(e) => setPB(e.target.value)} /></label>
        <label>Option B size (g/ml/ct)<input type="number" min="1" value={qB} onChange={(e) => setQB(e.target.value)} /></label>
      </div>
      {res && (
        <dl className="qs-lab-stats">
          <div><dt>Option A (per 100 units)</dt><dd>{fmt(res.unitA * 100, 2)}</dd></div>
          <div><dt>Option B (per 100 units)</dt><dd>{fmt(res.unitB * 100, 2)}</dd></div>
          <div><dt>Best value</dt><dd>{res.winner} ({fmt(res.savingsPct, 1)}% cheaper)</dd></div>
        </dl>
      )}
    </LabFrame>
  );
}

function SportsLab() {
  const [rA, setRA] = useState('1720'),
    [rB, setRB] = useState('1640'),
    [played, setPlayed] = useState('15'),
    [pts, setPts] = useState('34'),
    [total, setTotal] = useState('38');
  const res = calcSportsElo(Number(rA), Number(rB), Number(played), Number(pts), Number(total));
  return (
    <LabFrame
      kicker="Interactive analytics lab"
      title="Season pace projection & Elo win-probability calculator"
      note="Project full-season points pace and compute Elo win probability and rating shifts."
    >
      <div className="qs-query">
        <label>Team A Elo<input type="number" value={rA} onChange={(e) => setRA(e.target.value)} /></label>
        <label>Opponent Elo<input type="number" value={rB} onChange={(e) => setRB(e.target.value)} /></label>
        <label>Games played<input type="number" min="1" value={played} onChange={(e) => setPlayed(e.target.value)} /></label>
        <label>Current points<input type="number" min="0" value={pts} onChange={(e) => setPts(e.target.value)} /></label>
        <label>Season length<input type="number" min="1" value={total} onChange={(e) => setTotal(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Elo win probability</dt><dd>{fmt(res.expectedWinPct, 1)}%</dd></div>
        <div><dt>Elo delta (Win / Loss)</dt><dd>+{res.winDelta} / {res.lossDelta}</dd></div>
        <div><dt>Projected season finish</dt><dd>{fmt(res.projectedPoints, 1)} pts ({fmt(res.ppg, 2)} PPG)</dd></div>
      </dl>
    </LabFrame>
  );
}

function RealEstateRentLab() {
  const [price, setPrice] = useState('450000'),
    [rent, setRent] = useState('2400');
  const priceToRent = Number(rent) > 0 ? Number(price) / (Number(rent) * 12) : 0;
  const verdict =
    priceToRent <= 15
      ? 'Favors buying (low price-to-rent)'
      : priceToRent <= 20
        ? 'Balanced — depends on holding horizon'
        : 'Favors renting unless strong appreciation';
  return (
    <LabFrame
      kicker="Interactive housing benchmark"
      title="Price-to-rent ratio & gross rental yield analyzer"
      note="Benchmark local buying vs renting economics alongside the weekly Freddie Mac mortgage estimator above."
    >
      <div className="qs-query">
        <label>Home price ($)<input type="number" min="1" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        <label>Comparable monthly rent ($)<input type="number" min="1" value={rent} onChange={(e) => setRent(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Price-to-rent ratio</dt><dd>{fmt(priceToRent, 1)}×</dd></div>
        <div><dt>Gross annual rental yield</dt><dd>{priceToRent > 0 ? fmt(100 / priceToRent, 2) + '%' : '—'}</dd></div>
        <div><dt>Rule-of-thumb signal</dt><dd>{verdict}</dd></div>
      </dl>
    </LabFrame>
  );
}

function WeatherLab() {
  const [temp, setTemp] = useState('34'),
    [rh, setRh] = useState('68'),
    [wind, setWind] = useState('15');
  const res = calcWeatherComfort(Number(temp), Number(rh), Number(wind));
  return (
    <LabFrame
      kicker="Interactive meteorological lab"
      title="NOAA Heat Index, Wind Chill & Dew Point calculator"
      note="Compute feels-like thermal stress using official NOAA Rothfusz heat index and NWS wind chill equations."
    >
      <div className="qs-query">
        <label>Air temperature (°C)<input type="number" value={temp} onChange={(e) => setTemp(e.target.value)} /></label>
        <label>Relative humidity (%)<input type="number" min="1" max="100" value={rh} onChange={(e) => setRh(e.target.value)} /></label>
        <label>Wind speed (km/h)<input type="number" min="0" value={wind} onChange={(e) => setWind(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Feels like ({res.mode})</dt><dd>{fmt(res.feelsLikeC, 1)} °C ({fmt((res.feelsLikeC * 9) / 5 + 32, 1)} °F)</dd></div>
        <div><dt>Dew point</dt><dd>{fmt(res.dewPointC, 1)} °C</dd></div>
      </dl>
    </LabFrame>
  );
}

function EnvironmentLab() {
  const [kwh, setKwh] = useState('350'),
    [km, setKm] = useState('800'),
    [flights, setFlights] = useState('6');
  const res = calcCarbonFootprint(Number(kwh), Number(km), Number(flights));
  return (
    <LabFrame
      kicker="Interactive emissions estimator"
      title="Annual household carbon footprint (kgCO₂e)"
      note="Estimate electricity, car travel and aviation emissions using standard EPA/DEFRA intensity factors."
    >
      <div className="qs-query">
        <label>Monthly electricity (kWh)<input type="number" min="0" value={kwh} onChange={(e) => setKwh(e.target.value)} /></label>
        <label>Monthly driving (km)<input type="number" min="0" value={km} onChange={(e) => setKm(e.target.value)} /></label>
        <label>Annual flight hours<input type="number" min="0" value={flights} onChange={(e) => setFlights(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Total annual emissions</dt><dd>{fmt(res.totalKg / 1000, 2)} tCO₂e ({fmt(res.totalKg, 0)} kg)</dd></div>
        <div><dt>Mature trees to absorb/yr</dt><dd>~{fmt(res.treesEquivalent, 0)} trees</dd></div>
      </dl>
    </LabFrame>
  );
}

function AgricultureLab() {
  const [et0, setEt0] = useState('5.2'),
    [kc, setKc] = useState('1.15'),
    [rain, setRain] = useState('1.0'),
    [ha, setHa] = useState('4');
  const res = calcAgroIrrigation(Number(et0), Number(kc), Number(rain), Number(ha));
  return (
    <LabFrame
      kicker="Interactive agronomy lab"
      title="FAO crop irrigation water requirement (ETc)"
      note="Enter local ET₀ from Open-Meteo Agro and your crop coefficient (Kc) to compute net daily water volume."
    >
      <div className="qs-query">
        <label>Reference ET₀ (mm/day)<input type="number" min="0" step="0.1" value={et0} onChange={(e) => setEt0(e.target.value)} /></label>
        <label>Crop coefficient (Kc)<input type="number" min="0.1" max="1.5" step="0.05" value={kc} onChange={(e) => setKc(e.target.value)} /></label>
        <label>Effective rainfall (mm)<input type="number" min="0" step="0.1" value={rain} onChange={(e) => setRain(e.target.value)} /></label>
        <label>Field area (hectares)<input type="number" min="0.1" step="0.5" value={ha} onChange={(e) => setHa(e.target.value)} /></label>
      </div>
      {res && (
        <dl className="qs-lab-stats">
          <div><dt>Crop ETc demand</dt><dd>{fmt(res.cropNeedMm, 2)} mm/day</dd></div>
          <div><dt>Net irrigation needed</dt><dd>{fmt(res.netIrrigationMm, 2)} mm/day</dd></div>
          <div><dt>Daily water volume</dt><dd>{fmt(res.cubicMetersPerDay, 1)} m³ ({fmt(res.cubicMetersPerDay * 1000, 0)} L)</dd></div>
        </dl>
      )}
    </LabFrame>
  );
}

function EnergyLab() {
  const [kwh, setKwh] = useState('22'),
    [ci, setCi] = useState('180'),
    [solar, setSolar] = useState('6'),
    [price, setPrice] = useState('0.22');
  const res = calcEnergySolar(Number(kwh), Number(ci), Number(solar), Number(price));
  return (
    <LabFrame
      kicker="Interactive energy lab"
      title="Grid carbon emissions & rooftop solar payback estimator"
      note="Pair live grid carbon intensity (gCO₂/kWh) with solar sizing to model annual savings and payback."
    >
      <div className="qs-query">
        <label>Daily load (kWh)<input type="number" min="0" value={kwh} onChange={(e) => setKwh(e.target.value)} /></label>
        <label>Grid intensity (gCO₂/kWh)<input type="number" min="0" value={ci} onChange={(e) => setCi(e.target.value)} /></label>
        <label>Solar array (kW)<input type="number" min="0" step="0.5" value={solar} onChange={(e) => setSolar(e.target.value)} /></label>
        <label>Electricity tariff ($/kWh)<input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Annual grid emissions</dt><dd>{fmt(res.annualCo2Kg, 0)} kgCO₂</dd></div>
        <div><dt>Est. solar yield</dt><dd>{fmt(res.solarAnnualKwh, 0)} kWh/yr (${fmt(res.annualSavingsUsd, 0)})</dd></div>
        <div><dt>Simple solar payback</dt><dd>{res.paybackYears !== null ? `${fmt(res.paybackYears, 1)} years` : '—'}</dd></div>
      </dl>
    </LabFrame>
  );
}

function AutomotiveLab() {
  const [km, setKm] = useState('15000'),
    [evEff, setEvEff] = useState('16'),
    [elec, setElec] = useState('0.18'),
    [iceEff, setIceEff] = useState('7.5'),
    [fuel, setFuel] = useState('1.55'),
    [batt, setBatt] = useState('75'),
    [chg, setChg] = useState('11');
  const res = calcEvVsPetrol(
    Number(km),
    Number(evEff),
    Number(elec),
    Number(iceEff),
    Number(fuel),
    Number(batt),
    Number(chg),
  );
  return (
    <LabFrame
      kicker="Interactive EV & fuel lab"
      title="EV vs petrol running cost & charging time estimator"
      note="Compare per-100 km energy costs, 5-year fuel savings and 10–80% charging duration."
    >
      <div className="qs-query">
        <label>Annual driving (km)<input type="number" min="100" value={km} onChange={(e) => setKm(e.target.value)} /></label>
        <label>EV use (kWh/100km)<input type="number" min="5" value={evEff} onChange={(e) => setEvEff(e.target.value)} /></label>
        <label>Electricity ($/kWh)<input type="number" step="0.01" value={elec} onChange={(e) => setElec(e.target.value)} /></label>
        <label>Petrol (L/100km)<input type="number" step="0.5" value={iceEff} onChange={(e) => setIceEff(e.target.value)} /></label>
        <label>Petrol price ($/L)<input type="number" step="0.05" value={fuel} onChange={(e) => setFuel(e.target.value)} /></label>
        <label>Battery / Charger (kWh / kW)<input type="number" value={chg} onChange={(e) => setChg(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>EV vs Petrol / 100 km</dt><dd>${fmt(res.evCostPer100, 2)} vs ${fmt(res.iceCostPer100, 2)}</dd></div>
        <div><dt>5-year energy savings</dt><dd>${fmt(res.fiveYearSavings, 0)}</dd></div>
        <div><dt>10–80% charge ({batt} kWh)</dt><dd>{res.charge10to80Hrs !== null ? `${fmt(res.charge10to80Hrs, 1)} hrs` : '—'}</dd></div>
      </dl>
    </LabFrame>
  );
}

function SpaceLab() {
  const [alt, setAlt] = useState('408');
  const res = calcOrbitalMechanics(Number(alt));
  return (
    <LabFrame
      kicker="Interactive orbital mechanics"
      title="Satellite circular orbit speed & period calculator"
      note="Enter Earth orbital altitude (ISS ≈ 408 km, GPS ≈ 20,200 km, GEO ≈ 35,786 km) to compute velocity and period."
    >
      <div className="qs-query">
        <label>
          Orbital altitude (km)
          <input type="number" min="150" max="400000" value={alt} onChange={(e) => setAlt(e.target.value)} />
        </label>
        <label>
          Preset orbit
          <select value={alt} onChange={(e) => setAlt(e.target.value)}>
            <option value="408">ISS Low Earth Orbit (408 km)</option>
            <option value="550">Starlink LEO Shell (550 km)</option>
            <option value="20200">GPS Medium Earth Orbit (20,200 km)</option>
            <option value="35786">Geostationary Orbit (35,786 km)</option>
          </select>
        </label>
      </div>
      {res && (
        <dl className="qs-lab-stats">
          <div><dt>Circular orbital speed</dt><dd>{fmt(res.orbitalSpeedKmS, 2)} km/s</dd></div>
          <div><dt>Orbital period</dt><dd>{fmt(res.periodMin, 1)} min ({fmt(res.periodMin / 60, 2)} hr)</dd></div>
          <div><dt>Local escape velocity</dt><dd>{fmt(res.escapeSpeedKmS, 2)} km/s</dd></div>
        </dl>
      )}
    </LabFrame>
  );
}

function DeveloperLab() {
  const [cidr, setCidr] = useState('10.24.0.0/22');
  const res = calcCidrSubnet(cidr);
  return (
    <LabFrame
      kicker="Interactive engineering utility"
      title="IPv4 CIDR subnet & usable-host calculator"
      note="Compute exact network address, broadcast address, subnet mask and usable host capacity."
    >
      <div className="qs-query">
        <label>
          CIDR block
          <input type="text" value={cidr} onChange={(e) => setCidr(e.target.value)} placeholder="192.168.1.0/24" />
        </label>
      </div>
      {res ? (
        <dl className="qs-lab-stats">
          <div><dt>Network / Broadcast</dt><dd>{res.network} → {res.broadcast}</dd></div>
          <div><dt>Subnet mask</dt><dd>{res.mask}</dd></div>
          <div><dt>Usable hosts</dt><dd>{fmt(res.usableHosts, 0)} (of {fmt(res.totalAddresses, 0)})</dd></div>
        </dl>
      ) : (
        <p className="qs-muted">Enter a valid IPv4 CIDR block such as 10.0.0.0/24.</p>
      )}
    </LabFrame>
  );
}

function AcademicLab() {
  const [conf, setConf] = useState<'90' | '95' | '99'>('95'),
    [moe, setMoe] = useState('5'),
    [pop, setPop] = useState('100000');
  const n = calcSampleSize(conf, Number(moe), Number(pop));
  return (
    <LabFrame
      kicker="Interactive research design tool"
      title="Statistical sample size & margin-of-error calculator"
      note="Calculate minimum defensible survey or study sample size using Cochran’s finite-population correction."
    >
      <div className="qs-query">
        <label>
          Confidence level
          <select value={conf} onChange={(e) => setConf(e.target.value as '90' | '95' | '99')}>
            <option value="90">90% (Z = 1.645)</option>
            <option value="95">95% (Z = 1.96)</option>
            <option value="99">99% (Z = 2.576)</option>
          </select>
        </label>
        <label>Margin of error (%)<input type="number" min="0.5" max="20" step="0.5" value={moe} onChange={(e) => setMoe(e.target.value)} /></label>
        <label>Population size (0 = infinite)<input type="number" min="0" value={pop} onChange={(e) => setPop(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Minimum sample size (n)</dt><dd>{n !== null ? fmt(n, 0) + ' respondents' : '—'}</dd></div>
      </dl>
    </LabFrame>
  );
}

function EntertainmentLab() {
  const [eps, setEps] = useState('24'),
    [mins, setMins] = useState('48'),
    [sub, setSub] = useState('15.99');
  const hrs = (Math.max(0, Number(eps)) * Math.max(0, Number(mins))) / 60;
  const costPerHr = hrs > 0 ? Number(sub) / hrs : 0;
  return (
    <LabFrame
      kicker="Interactive media utility"
      title="Series watch-time & subscription value analyzer"
      note="Estimate total binge runtime and true cost-per-hour for any streaming subscription."
    >
      <div className="qs-query">
        <label>Episodes<input type="number" min="1" value={eps} onChange={(e) => setEps(e.target.value)} /></label>
        <label>Minutes / episode<input type="number" min="1" value={mins} onChange={(e) => setMins(e.target.value)} /></label>
        <label>Monthly subscription ($)<input type="number" min="0" step="0.5" value={sub} onChange={(e) => setSub(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Total watch time</dt><dd>{fmt(hrs, 1)} hours ({fmt(hrs / 2, 1)} evenings @ 2h)</dd></div>
        <div><dt>Cost per hour watched</dt><dd>${fmt(costPerHr, 2)} / hr</dd></div>
      </dl>
    </LabFrame>
  );
}

function FoodLab() {
  const [pro, setPro] = useState('32'),
    [carb, setCarb] = useState('48'),
    [fat, setFat] = useState('14'),
    [fromS, setFromS] = useState('4'),
    [toS, setToS] = useState('6');
  const res = calcFoodMacros(Number(pro), Number(carb), Number(fat), Number(fromS), Number(toS));
  return (
    <LabFrame
      kicker="Interactive nutrition & kitchen lab"
      title="Macro calorie split & recipe serving scaler"
      note="Calculate exact kcal breakdown from grams of protein, carbs & fat and compute ingredient scaling multiplier."
    >
      <div className="qs-query">
        <label>Protein (g)<input type="number" min="0" value={pro} onChange={(e) => setPro(e.target.value)} /></label>
        <label>Carbs (g)<input type="number" min="0" value={carb} onChange={(e) => setCarb(e.target.value)} /></label>
        <label>Fat (g)<input type="number" min="0" value={fat} onChange={(e) => setFat(e.target.value)} /></label>
        <label>Recipe servings<input type="number" min="1" value={fromS} onChange={(e) => setFromS(e.target.value)} /></label>
        <label>Target servings<input type="number" min="1" value={toS} onChange={(e) => setToS(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Total energy</dt><dd>{fmt(res.totalKcal, 0)} kcal</dd></div>
        <div><dt>Macro split (P / C / F)</dt><dd>{fmt(res.proteinPct, 0)}% / {fmt(res.carbsPct, 0)}% / {fmt(res.fatPct, 0)}%</dd></div>
        <div><dt>Ingredient multiplier</dt><dd>{fmt(res.scaleFactor, 2)}×</dd></div>
      </dl>
    </LabFrame>
  );
}

function CareersLab() {
  const [base, setBase] = useState('120000'),
    [bonus, setBonus] = useState('10'),
    [eq, setEq] = useState('25000'),
    [tax, setTax] = useState('26'),
    [hrs, setHrs] = useState('42');
  const res = calcTotalComp(Number(base), Number(bonus), Number(eq), Number(tax), Number(hrs));
  return (
    <LabFrame
      kicker="Interactive compensation lab"
      title="Total compensation, net take-home & effective hourly rate"
      note="Evaluate job offers across base salary, target bonus, annual equity, tax rate and weekly hours."
    >
      <div className="qs-query">
        <label>Base salary ($)<input type="number" min="0" value={base} onChange={(e) => setBase(e.target.value)} /></label>
        <label>Bonus (%)<input type="number" min="0" value={bonus} onChange={(e) => setBonus(e.target.value)} /></label>
        <label>Annual equity ($)<input type="number" min="0" value={eq} onChange={(e) => setEq(e.target.value)} /></label>
        <label>Est. effective tax (%)<input type="number" min="0" max="65" value={tax} onChange={(e) => setTax(e.target.value)} /></label>
        <label>Weekly hours<input type="number" min="1" value={hrs} onChange={(e) => setHrs(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Total gross comp</dt><dd>${fmt(res.totalGross, 0)} / yr</dd></div>
        <div><dt>Est. monthly net</dt><dd>${fmt(res.netMonthly, 0)} / mo</dd></div>
        <div><dt>Effective hourly rate</dt><dd>${fmt(res.effectiveHourly, 2)} / hr</dd></div>
      </dl>
    </LabFrame>
  );
}

function GovernmentLab() {
  const [billions, setBillions] = useState('850'),
    [popM, setPopM] = useState('340');
  const perPerson = Number(popM) > 0 ? (Number(billions) * 1000) / Number(popM) : 0;
  return (
    <LabFrame
      kicker="Interactive civic transparency tool"
      title="Public budget per-capita & household translator"
      note="Convert agency budget authority (billions USD) from USAspending.gov into exact per-person and per-household figures."
    >
      <div className="qs-query">
        <label>Budget amount (billion USD)<input type="number" min="0" value={billions} onChange={(e) => setBillions(e.target.value)} /></label>
        <label>Population (millions)<input type="number" min="1" value={popM} onChange={(e) => setPopM(e.target.value)} /></label>
      </div>
      <dl className="qs-lab-stats">
        <div><dt>Per resident</dt><dd>${fmt(perPerson, 2)} / year</dd></div>
        <div><dt>Per 2.5-person household</dt><dd>${fmt(perPerson * 2.5, 2)} / year</dd></div>
      </dl>
    </LabFrame>
  );
}

const labs: Record<string, () => React.ReactNode> = {
  health: HealthLab,
  technology: TechnologyLab,
  science: ScienceLab,
  education: EducationLab,
  legal: LegalLab,
  business: BusinessLab,
  economics: EconomicsLab,
  news: NewsLab,
  travel: TravelLab,
  shopping: ShoppingLab,
  sports: SportsLab,
  'real-estate': RealEstateRentLab,
  weather: WeatherLab,
  environment: EnvironmentLab,
  agriculture: AgricultureLab,
  energy: EnergyLab,
  automotive: AutomotiveLab,
  space: SpaceLab,
  developer: DeveloperLab,
  academic: AcademicLab,
  entertainment: EntertainmentLab,
  food: FoodLab,
  careers: CareersLab,
  government: GovernmentLab,
};

export default function SectorLab({ slug }: { slug: string }) {
  const Comp = labs[slug];
  return Comp ? <Comp /> : null;
}
