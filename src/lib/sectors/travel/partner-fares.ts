import { cabins, childrenAges } from './explore-types';
import type { Row } from '../source';
import type { FareSource, FlightLeg, RecordItem, Values } from '../types';
import { carrier, priceRecord } from './fare-record';

const base =
  'https://partners.api.skyscanner.net/apiservices/v3/flights/live/search/';
const units: Record<string, number> = {
  PRICE_UNIT_WHOLE: 1,
  PRICE_UNIT_CENTI: 100,
  PRICE_UNIT_MILLI: 1000,
  PRICE_UNIT_MICRO: 1000000,
};
const pad = (value: number) => String(value).padStart(2, '0');
function stamp(t?: Row) {
  if (
    !t ||
    !Number.isInteger(t.year) ||
    !(t.month >= 1 && t.month <= 12) ||
    !(t.day >= 1 && t.day <= 31) ||
    !(t.hour >= 0 && t.hour <= 23) ||
    !(t.minute >= 0 && t.minute <= 59)
  )
    return;
  return (
    [t.year, pad(t.month), pad(t.day)].join('-') +
    'T' +
    pad(t.hour) +
    ':' +
    pad(t.minute)
  );
}
function leg(detail: Row, r: Row): FlightLeg {
  const segments = (detail.segmentIds || []).flatMap((id: string) => {
    const s = r.segments?.[id];
    if (!s) return [];
    const c = r.carriers?.[s.marketingCarrierId];
    return [
      {
        from: r.places?.[s.originPlaceId]?.iata,
        to: r.places?.[s.destinationPlaceId]?.iata,
        departs: stamp(s.departureDateTime),
        arrives: stamp(s.arrivalDateTime),
        number: [c?.iata, s.marketingFlightNumber].filter(Boolean).join(' '),
        operatedBy: r.carriers?.[s.operatingCarrierId]?.name,
      },
    ];
  });
  return {
    from: r.places?.[detail.originPlaceId]?.iata,
    to: r.places?.[detail.destinationPlaceId]?.iata,
    departs: stamp(detail.departureDateTime),
    arrives: stamp(detail.arrivalDateTime),
    minutes: detail.durationInMinutes,
    stops: detail.stopCount,
    segments,
  };
}
export function partnerOptions(r: Row, v: Values) {
  const matched: RecordItem[] = [];
  const sourceUrl =
    'https://www.skyscanner.co.in/transport/flights/' +
    [
      v.from,
      v.to,
      v.depart.replaceAll('-', ''),
      ...(v.return ? [v.return.replaceAll('-', '')] : []),
    ].join('/') +
    '/';
  for (const itinerary of Object.values(r.itineraries || {}) as Row[]) {
    const ids: string[] = itinerary.legIds || [];
    if (ids.length !== (v.return ? 2 : 1) || ids.some((id) => !r.legs?.[id]))
      continue;
    const [outbound, inbound] = ids.map((id) => leg(r.legs[id], r));
    if (
      outbound.from !== v.from ||
      outbound.to !== v.to ||
      outbound.departs?.slice(0, 10) !== v.depart ||
      (v.return &&
        (inbound?.from !== v.to ||
          inbound?.to !== v.from ||
          inbound?.departs?.slice(0, 10) !== v.return))
    )
      continue;
    const c = r.carriers?.[r.legs[ids[0]].marketingCarrierIds?.[0]];
    for (const opt of itinerary.pricingOptions || []) {
      if (opt.items?.length !== 1) continue;
      const item = opt.items[0],
        seller = r.agents?.[item.agentId]?.name,
        price = opt.price;
      if (
        !seller ||
        !/^https:\/\//i.test(item.deepLink || '') ||
        !units[price?.unit] ||
        Number(price?.amount) <= 0
      )
        continue;
      const number = outbound.segments
        ?.map((s) => s.number)
        .filter(Boolean)
        .join(' → ');
      matched.push(
        ...priceRecord(
          v,
          v.depart,
          seller,
          sourceUrl,
          {
            value: Number(price.amount) / units[price.unit],
            currencyCode: 'INR',
          },
          number || c?.name || 'Flight offer',
          carrier(c?.iata, c?.name),
          {
            'Comparison provider': 'Skyscanner',
            'Booking site': seller,
            'Outbound departure': outbound.departs,
            'Outbound arrival': outbound.arrives,
            Stops: outbound.stops,
            'Outbound duration (minutes)': outbound.minutes,
            'Return departure': inbound?.departs,
          },
          [{ name: 'Check ' + seller, url: item.deepLink }],
          { outbound, inbound, cabin: cabins[v.cabin] || 'Economy' },
          [...ids, item.agentId, opt.id].join('/'),
          'quote',
        ),
      );
    }
  }
  return matched;
}
export async function partnerFares(
  v: Values,
): Promise<{ items: RecordItem[]; source: FareSource } | null> {
  const key = process.env.SKYSCANNER_API_KEY;
  if (!key) return null;
  const queryLeg = (from: string, to: string, day: string) => {
    const [year, month, date] = day.split('-').map(Number);
    return {
      originPlaceId: { iata: from },
      destinationPlaceId: { iata: to },
      date: { year, month, day: date },
    };
  };
  const cutoff = Date.now() + 14500;
  async function request(path: string, body?: unknown) {
    const remaining = cutoff - Date.now();
    if (remaining < 200) throw Error('Flight search timed out');
    const response = await fetch(base + path, {
      method: 'POST',
      headers: { 'x-api-key': key!, 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(Math.min(8000, remaining)),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error('Partner search unavailable');
    }
    return response.json();
  }
  const queryLegs = [queryLeg(v.from, v.to, v.depart)];
  if (v.return) queryLegs.push(queryLeg(v.to, v.from, v.return));
  let reply = await request('create', {
    query: {
      market: 'IN',
      locale: 'en-GB',
      currency: 'INR',
      adults:
        Number(v.adults || 1) +
        childrenAges(v.ages).filter((a) => a >= 16).length,
      cabinClass:
        'CABIN_CLASS_' +
        (
          {
            economy: 'ECONOMY',
            premiumeconomy: 'PREMIUM_ECONOMY',
            business: 'BUSINESS',
            first: 'FIRST',
          } as Record<string, string>
        )[v.cabin || 'economy'],
      childrenAges: childrenAges(v.ages).filter((a) => a < 16),
      queryLegs,
    },
  });
  const token = reply.sessionToken;
  const buckets: Row = {};
  let complete = false;
  for (let step = 0; step < 4; step++) {
    if (reply.action === 'RESULT_ACTION_REPLACED')
      Object.keys(buckets).forEach((k) => delete buckets[k]);
    for (const [name, values] of Object.entries(reply.content?.results || {}))
      if (values && typeof values === 'object')
        buckets[name] = { ...buckets[name], ...values };
    if (reply.status === 'RESULT_STATUS_COMPLETE') {
      complete = true;
      break;
    }
    if (!token || step === 3) break;
    await new Promise((done) => setTimeout(done, 650));
    try {
      reply = await request('poll/' + encodeURIComponent(token));
    } catch {
      break;
    }
  }
  const items = partnerOptions(buckets, v);
  return {
    items,
    source: {
      name: 'Skyscanner partner inventory',
      count: new Set(items.map((p) => p.id)).size,
      status: !complete ? 'partial' : items.length ? 'returned' : 'empty',
    },
  };
}
