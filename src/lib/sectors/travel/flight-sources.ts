import { priceRecord, carrier, carrierCodes } from './fare-record';
import type { FlightSegment, RecordItem, Values } from '../types';
import type { Row } from '../source';

export function minutesFor(value: unknown) {
  const m = String(value || '').match(
    /^(?:PT)?(?:(\d+)\s*H\s*)?(?:(\d+)\s*M)?$/i,
  );
  if (!m || (!m[1] && !m[2])) return;
  const minutes = Number(m[1] || 0) * 60 + Number(m[2] || 0);
  return minutes > 0 ? minutes : undefined;
}
function inSearch(day: string, v: Values, month: boolean) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    (month
      ? day.startsWith(v.depart.slice(0, 7)) &&
        day >= new Date().toISOString().slice(0, 10)
      : day === v.depart)
  );
}
const isoDay = (compact = '') =>
  /^\d{8}$/.test(compact)
    ? compact.slice(0, 4) + '-' + compact.slice(4, 6) + '-' + compact.slice(6)
    : '';
const amount = (text: string) => Number(text.replace(/[,₹\s]/g, ''));
export function indexedFares(
  doc: Document,
  v: Values,
  url: string,
  month: boolean,
): RecordItem[] {
  return Array.from(
    doc.querySelectorAll('a[data-testid^="dealCard_"][href]'),
  ).flatMap((card) => {
    const href = new URL(card.getAttribute('href')!, url);
    if (href.origin !== new URL(url).origin) return [];
    const parts = href.pathname.match(
      /^\/transport\/flights\/([A-Z]{3})\/([A-Z]{3})\/(\d{8})(?:\/(\d{8}))?\/?$/i,
    );
    if (
      !parts ||
      parts[1].toUpperCase() !== v.from ||
      parts[2].toUpperCase() !== v.to
    )
      return [];
    const day = isoDay(parts[3]),
      back = isoDay(parts[4]);
    if (!inSearch(day, v, month) || back !== (v.return || '')) return [];
    const button = card.querySelector('[data-testid="deal-price-button"]');
    const visible = button?.textContent?.match(/₹\s*[\d,]+(?:\.\d+)?/);
    if (!visible || (href.searchParams.get('currency') || 'INR') !== 'INR')
      return [];
    const cost = amount(visible[0]);
    const leg =
      card.querySelector('[data-testid="flight-leg"]')?.textContent?.trim() ||
      '';
    const stopCount = (value: string) =>
      /^(direct|nonstop|non-stop)$/i.test(value)
        ? 0
        : /^(\d+) stops?$/i.exec(value)?.[1];
    const stops = stopCount(leg),
      returnCount = stopCount(
        card
          .querySelectorAll('[data-testid="flight-leg"]')[1]
          ?.textContent?.trim() || '',
      );
    const copy = (
      card.querySelector('[data-testid="deal-main-block"]') || card
    ).cloneNode(true) as Element;
    copy.querySelectorAll('style,script').forEach((n) => n.remove());
    const text = copy.textContent || '';
    const airline = text
      .match(
        /\bwith\s+([^.|]+?)(?=(?:Direct|Non-stop|Indirect|\d+\s+stops?|from\s*₹|\.|$))/i,
      )?.[1]
      ?.trim()
      .slice(0, 80);
    const label = airline || 'Published route offer';
    return priceRecord(
      v,
      day,
      'Skyscanner',
      url,
      { value: cost, currencyCode: 'INR' },
      label + ' · ' + day,
      carrier(undefined, airline),
      {
        Airline: airline,
        'Outbound stops': leg || undefined,
        'Booking channel': 'Comparison site',
      },
      [{ name: 'Compare on Skyscanner', url: href.href }],
      {
        inbound: back
          ? {
              from: v.to,
              to: v.from,
              stops:
                returnCount === undefined ? undefined : Number(returnCount),
            }
          : undefined,
        outbound: {
          from: v.from,
          to: v.to,
          stops: stops === undefined ? undefined : Number(stops),
        },
      },
      [back, label, leg, href.searchParams.get('priceSourceId') || ''].join(
        '/',
      ),
    );
  });
}
function localDate(text: string) {
  const m = String(text || '').match(
    /^(?:[A-Za-z]{3}-)?(\d{2})([A-Za-z]{3})(\d{4})$/,
  );
  if (!m) return '';
  const month =
    [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ].indexOf(m[2]) + 1;
  return month ? m[3] + '-' + String(month).padStart(2, '0') + '-' + m[1] : '';
}
function stamp(date: string, time: string) {
  return localDate(date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    ? localDate(date) + 'T' + time
    : undefined;
}
export function easyFares(
  doc: Document,
  v: Values,
  url: string,
  month: boolean,
) {
  if (v.return || !/₹/.test(doc.body.textContent || '')) return [];
  return Array.from(
    doc.querySelectorAll('[data-legs][data-depairport]'),
  ).flatMap((card) => {
    const attr = (key: string) => card.getAttribute('data-' + key) || '';
    const day = localDate(attr('depdate'));
    if (
      attr('depairport') !== v.from ||
      attr('arrairport') !== v.to ||
      !inSearch(day, v, month)
    )
      return [];
    let parts: Row[];
    try {
      parts = JSON.parse(attr('legs'));
    } catch {
      return [];
    }
    if (
      !Array.isArray(parts) ||
      !parts.length ||
      parts[0].org !== v.from ||
      parts.at(-1)?.dest !== v.to ||
      parts.some((s, i) => i > 0 && s.org !== parts[i - 1].dest)
    )
      return [];
    const segments: FlightSegment[] = parts.map((leg) => ({
      from: leg.org,
      to: leg.dest,
      number: [leg.airCode, leg.fltNum].filter(Boolean).join(' '),
      departs: stamp(leg.depDT, leg.depTM),
      arrives: stamp(leg.arrDT, leg.arrTM),
    }));
    const id = attr('airline'),
      name = Object.keys(carrierCodes)
        .find((n) => carrierCodes[n] === id)
        ?.replace(/\b\w/g, (c) => c.toUpperCase());
    const stops = /^\d+$/.test(attr('stops'))
      ? Number(attr('stops'))
      : undefined;
    const flight = {
      outbound: {
        from: v.from,
        to: v.to,
        departs: segments[0].departs,
        arrives: segments.at(-1)?.arrives,
        minutes: minutesFor(attr('duration')),
        stops,
        segments,
      },
      aircraft: attr('aircraft') || undefined,
      conditions:
        attr('refundable') === 'true'
          ? 'Listed as refundable. Check the fare rules and cancellation fees.'
          : attr('refundable') === 'false'
            ? 'Listed as non-refundable.'
            : undefined,
    };
    return priceRecord(
      v,
      day,
      'EaseMyTrip',
      url,
      { value: attr('price'), currencyCode: 'INR' },
      segments.map((s) => s.number).join(' → '),
      carrier(id, name),
      {
        'Departs (local)': flight.outbound.departs,
        'Arrives (local)': flight.outbound.arrives,
        Stops: stops,
        Duration: attr('duration'),
        'Connecting airports': segments
          .slice(0, -1)
          .map((s) => s.to)
          .join(', '),
        Aircraft: flight.aircraft,
        'Ticket conditions': flight.conditions,
      },
      [{ name: 'Check EaseMyTrip', url }],
      flight,
      parts
        .map((s) =>
          [s.airCode, s.fltNum, s.depDT, s.depTM, s.fareCls].join(':'),
        )
        .join('/'),
    );
  });
}

function makeStamp(part?: Row) {
  if (!part || !/^\d\d:\d\d$/.test(part.time || '')) return;
  const match = String(part.date || '').match(
    /^(?:\w{3},\s*)?(\d{1,2}) (\w{3}) (?:20)?(\d{2})$/,
  );
  if (!match) return;
  return stamp(
    match[1].padStart(2, '0') + match[2] + '20' + match[3],
    part.time,
  );
}
export function makeFares(
  doc: Document,
  v: Values,
  url: string,
  month: boolean,
) {
  if (v.return) return [];
  let data: Row;
  try {
    data = JSON.parse(doc.getElementById('__NEXT_DATA__')?.textContent || '{}')
      .props?.pageProps?.data?.state?.listing;
  } catch {
    return [];
  }
  const search = data?.flightSearchParams;
  if (
    search?.tripType !== 'O' ||
    Number(search.numAdult) !== 1 ||
    Number(search.numChildren) !== 0 ||
    Number(search.numInfant) !== 0
  )
    return [];
  const found: RecordItem[] = [];
  for (const group of data.clusterData?.filteredJourneys || []) {
    if (group.journeyKeys?.length !== 1) continue;
    const key = group.journeyKeys[0],
      trip = data.journeyMap?.data?.[key];
    if (!trip || trip.depCityCd !== v.from || trip.arrCityCd !== v.to) continue;
    const ids = String(key)
      .split('|')
      .map((s) => s.split('$'));
    const segments: FlightSegment[] = (trip.flightDetail?.legList || []).map(
      (s: Row, i: number) => ({
        from: ids[i]?.[0],
        to: ids[i]?.[1],
        departs: makeStamp(s.depart),
        arrives: makeStamp(s.arrival),
        number: s.legID?.replace('-', ' '),
      }),
    );
    const day = segments[0]?.departs?.slice(0, 10) || '';
    if (
      !inSearch(day, v, month) ||
      segments.length !== ids.length ||
      segments[0].from !== v.from ||
      segments.at(-1)?.to !== v.to ||
      segments.some(
        (s, i) =>
          !s.number ||
          !s.departs ||
          s.departs.replace('T', ' ') !== ids[i][2] ||
          (i > 0 && s.from !== segments[i - 1].to),
      )
    )
      continue;
    const follow = new URL('https://www.makemytrip.com/flight/search');
    follow.search = new URLSearchParams({
      itinerary: v.from + '-' + v.to + '-' + day.split('-').reverse().join('/'),
      tripType: 'O',
      paxType: 'A-1_C-0_I-0',
      cabinClass: 'E',
    }).toString();
    const variants = group.collapsedMultiFare?.fareList;
    for (const fare of Array.isArray(variants) && variants.length
      ? variants
      : [group]) {
      if (
        !/^₹\s*[\d,.]+$/.test(fare.finalFare || '') ||
        amount(fare.finalFare) !== Number(fare.fare)
      )
        continue;
      const service = (id: string) =>
        fare.services?.find((s: Row) => s.serviceID === id)?.text;
      const cabin = service('CABIN_BAGGAGE_ALLOWANCE'),
        checked = service('CHECKIN_BAGGAGE_ALLOWANCE');
      const details = {
        outbound: {
          from: v.from,
          to: v.to,
          departs: segments[0].departs,
          arrives: segments.at(-1)?.arrives,
          stops: Number.isInteger(trip.stops) ? trip.stops : undefined,
          minutes: minutesFor(
            String(trip.duration?.h) + 'h ' + String(trip.duration?.m) + 'm',
          ),
          segments,
        },
        cabin: search.cabinClass === 'E' ? 'Economy' : undefined,
        cabinBag: cabin,
        checkedBag: checked,
        conditions: service('REFUNDABLE'),
      };
      found.push(
        ...priceRecord(
          v,
          day,
          'MakeMyTrip',
          url,
          { value: fare.fare, currencyCode: 'INR' },
          segments.map((s) => s.number).join(' → ') +
            (fare.title ? ' · ' + fare.title : ''),
          carrier(group.airlineCodes?.[0], group.simpleAirlineHeading?.nm),
          {
            'Ticket type': fare.title,
            'Outbound departure': details.outbound.departs,
            'Outbound arrival': details.outbound.arrives,
            Stops: details.outbound.stops,
            'Cabin baggage': cabin,
            'Checked baggage': checked,
            Cancellation: details.conditions,
            'Date changes': service('AMENDABLE'),
            'Seat selection': service('SEAT'),
          },
          [{ name: 'Check MakeMyTrip', url: follow.href }],
          details,
          [key, fare.title || '', fare.fareID || ''].join('/'),
        ),
      );
    }
  }
  return found;
}
