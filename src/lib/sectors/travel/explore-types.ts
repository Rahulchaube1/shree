export type ExplorePrice = {
  from: string;
  to: string;
  depart: string;
  back?: string;
  amount: number;
  unit: string;
  source: string;
  url: string;
  airline?: string;
  airlineCode?: string;
  stops?: number;
  returnStops?: number;
  minutes?: number;
  localTime?: string;
  cabinBag?: string;
  checkedBag?: string;
};
export type ExplorePlace = {
  code: string;
  name: string;
  airport: string;
  country: string;
  region: string;
  lat: number;
  lon: number;
};
export type ExploreRoute = {
  from: string;
  to: string;
  minutes?: number;
  airlines: string[];
  url: string;
};
export type Destination = ExplorePlace & {
  routes: ExploreRoute[];
  fares: ExplorePrice[];
};
export type ExploreFeed = {
  origin: ExplorePlace;
  destinations: Destination[];
  sources: { name: string; url: string; available: boolean }[];
  rates: Record<string, number>;
  rateDate?: string;
  checkedAt: string;
  stale?: boolean;
};
export const cabins: Record<string, string> = {
  economy: 'Economy',
  premiumeconomy: 'Premium economy',
  business: 'Business',
  first: 'First',
};
export const childrenAges = (value?: string) =>
  (value || '').split(',').filter(Boolean).map(Number);
export function partyText(v: Record<string, string>) {
  const adults = Number(v.adults) || 1,
    kids = childrenAges(v.ages).length;
  return (
    adults +
    ' adult' +
    (adults === 1 ? '' : 's') +
    (kids ? ' · ' + kids + ' ' + (kids === 1 ? 'child' : 'children') : '') +
    ' · ' +
    (cabins[v.cabin] || 'Economy')
  );
}
export function singleEconomy(v: Record<string, string>) {
  return (
    (!v.adults || v.adults === '1') &&
    !v.ages &&
    (!v.cabin || v.cabin === 'economy')
  );
}
export function conversion(
  value: number,
  from: string,
  to: string,
  rates: Record<string, number>,
) {
  if (from === to) return value;
  return rates[from] > 0 && rates[to] > 0
    ? (value * rates[to]) / rates[from]
    : undefined;
}
export type ExploreFilters = {
  kind: string;
  timing: string;
  depart: string;
  back: string;
  month: string;
  length: string;
  money: string;
  budget: string;
  stops: string;
  airline: string;
  hours: string;
  time: string;
  bags: string;
  region: string;
  query: string;
  priced: string;
  adults: string;
  ages: string;
  cabin: string;
};
export function fitsFare(
  f: ExplorePrice,
  q: ExploreFilters,
  rates: Record<string, number>,
  partyMatched = false,
) {
  if (!partyMatched && !singleEconomy(q)) return false;
  if ((q.kind === 'return') !== Boolean(f.back)) return false;
  if (q.timing === 'specific') {
    if (f.depart !== q.depart || (q.kind === 'return' && f.back !== q.back))
      return false;
  } else {
    if (q.month && !f.depart.startsWith(q.month)) return false;
    if (f.back && q.length) {
      const nights = (Date.parse(f.back) - Date.parse(f.depart)) / 86400000;
      if (
        q.length === 'weekend' &&
        (nights < 1 ||
          nights > 3 ||
          ![4, 5, 6].includes(new Date(f.depart + 'T12:00Z').getUTCDay()))
      )
        return false;
      if (
        (q.length === 'week' && (nights < 6 || nights > 8)) ||
        (q.length === 'fortnight' && (nights < 13 || nights > 15))
      )
        return false;
    }
  }
  const price = conversion(f.amount, f.unit, q.money, rates);
  if (q.budget && (price === undefined || price > Number(q.budget)))
    return false;
  if (q.airline && f.airlineCode !== q.airline && f.airline !== q.airline)
    return false;
  if (
    q.stops &&
    (f.stops === undefined ||
      f.stops > Number(q.stops) ||
      (f.back &&
        (f.returnStops === undefined || f.returnStops > Number(q.stops))))
  )
    return false;
  if (q.hours && (!f.minutes || f.minutes > 60 * Number(q.hours))) return false;
  if (
    q.time &&
    (!f.localTime ||
      String(Math.floor(Number(f.localTime.slice(11, 13)) / 6)) !== q.time)
  )
    return false;
  if (q.bags && !(q.bags === 'cabin' ? f.cabinBag : f.checkedBag)) return false;
  return true;
}
