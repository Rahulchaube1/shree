import type { RecordItem } from '../types';
export const fareKeys = [
  'unit',
  'budgetMin',
  'budgetMax',
  'airline',
  'seller',
  'stops',
  'departTime',
  'order',
  'view',
  'pricing',
  'bag',
] as const;
export type FareKey = (typeof fareKeys)[number];
export type FareFilters = Partial<Record<FareKey, string>>;
export const airlineName = (p: RecordItem) =>
  p.carrier?.name || p.facts.find((f) => f.label === 'Airline')?.value || '';
export function compareFares(items: RecordItem[], f: FareFilters) {
  const min = f.budgetMin?.trim() ? Number(f.budgetMin) : 0;
  const max = f.budgetMax?.trim() ? Number(f.budgetMax) : Infinity;
  const results = items.filter((p) => {
    const fare = p.fare,
      leg = p.flight?.outbound;
    if (
      !fare ||
      fare.currency !== f.unit ||
      fare.amount < min ||
      fare.amount > max
    )
      return false;
    if (
      (f.airline && airlineName(p) !== f.airline) ||
      (f.seller && fare.seller !== f.seller) ||
      (f.pricing && fare.kind !== f.pricing)
    )
      return false;
    if (f.bag === 'rules' && !p.flight?.checkedBag && !p.flight?.cabinBag)
      return false;
    const stopCount = leg?.stops;
    if (
      f.stops &&
      (stopCount === undefined ? 'unknown' : String(Math.min(2, stopCount))) !==
        f.stops
    )
      return false;
    const hour = leg?.departs?.match(/T(\d\d):/)?.[1];
    return (
      !f.departTime ||
      (hour === undefined
        ? 'unknown'
        : String(Math.floor(Number(hour) / 6))) === f.departTime
    );
  });
  return results.sort((a, b) => {
    if (f.order === 'short') {
      const x = a.flight?.outbound.minutes ?? Infinity,
        y = b.flight?.outbound.minutes ?? Infinity;
      if (x !== y) return x - y;
    }
    if (f.order === 'early') {
      const x = a.flight?.outbound.departs || '\uffff',
        y = b.flight?.outbound.departs || '\uffff';
      if (x !== y) return x.localeCompare(y);
    }
    return (
      (f.order === 'high' ? -1 : 1) * (a.fare!.amount - b.fare!.amount) ||
      a.fare!.seller.localeCompare(b.fare!.seller) ||
      a.id.localeCompare(b.id)
    );
  });
}
export function money(amount: number, currency: string) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    maximumFractionDigits: 2,
  }).format(amount);
}
export function formatMinutes(n?: number) {
  if (!n) return '';
  return [
    Math.floor(n / 60) ? Math.floor(n / 60) + 'h' : '',
    n % 60 ? (n % 60) + 'm' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function itineraryKey(p: RecordItem) {
  if (!p.flight || !p.fare) return;
  const legs = [
    p.flight.outbound,
    ...(p.fare.returnDate ? [p.flight.inbound] : []),
  ];
  const parts: string[] = [];
  for (const leg of legs) {
    if (!leg?.segments?.length) return;
    for (const segment of leg.segments) {
      if (!segment.number || !segment.departs || !segment.from || !segment.to)
        return;
      const number = segment.number.replace(/[^a-z0-9]/gi, '').toUpperCase();
      parts.push(
        [number, segment.from, segment.to, segment.departs.slice(0, 16)].join(
          '/',
        ),
      );
    }
  }
  return parts.join('|');
}
