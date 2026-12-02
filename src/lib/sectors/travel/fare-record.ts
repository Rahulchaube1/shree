import { num, record, type Row } from '../source';
import type { FlightDetails, RecordItem, Values } from '../types';
export const carrierCodes: Record<string, string> = {
  indigo: '6E',
  'air india': 'AI',
  'air india express': 'IX',
  'akasa air': 'QP',
  spicejet: 'SG',
  'alliance air': '9I',
  'star air': 'S5',
  fly91: 'IC',
  ryanair: 'FR',
};
export function carrier(code?: string, name?: string) {
  const iata = (
    code ||
    carrierCodes[name?.toLowerCase() || ''] ||
    ''
  ).toUpperCase();
  return /^[A-Z0-9]{2}$/.test(iata)
    ? { code: iata, name: name || iata }
    : undefined;
}
const route = (v: Values) => v.from + ' → ' + v.to;
export function priceRecord(
  v: Values,
  day: string,
  seller: string,
  url: string,
  price: Row,
  name: string,
  airline: RecordItem['carrier'],
  detail: Row,
  links: RecordItem['links'],
  flight?: FlightDetails,
  option = '',
  kind: 'quote' | 'published' = 'published',
) {
  const amount = num(price.value),
    currency = price.currencyCode;
  if (
    amount === null ||
    amount <= 0 ||
    typeof currency !== 'string' ||
    !/^[A-Z]{3}$/.test(currency)
  )
    return [];
  return [
    record(
      seller,
      name,
      url,
      {
        Route: route(v),
        [v.return ? 'Round-trip fare from' : 'One-way fare from']:
          currency + ' ' + amount.toFixed(2),
        Airline: airline?.name,
        ...detail,
      },
      {
        id: [
          day,
          v.return,
          route(v),
          name,
          flight?.outbound.departs,
          flight?.inbound?.departs,
          option,
        ].join('/'),
        flight,
        date: day,
        dateLabel: 'Travel date',
        carrier: airline,
        links,
        fare: {
          amount,
          currency,
          seller,
          kind,
          route: route(v),
          departure: day,
          returnDate: v.return || undefined,
        },
      },
    ),
  ];
}
