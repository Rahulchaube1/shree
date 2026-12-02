import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { JSDOM } from 'jsdom';
registerHooks({
  resolve(s, c, next) {
    if (
      c.parentURL?.includes('/src/lib/sectors/') &&
      /^\.\.?\/[\w/-]+$/.test(s)
    )
      return next(s + '.ts', c);
    return next(s, c);
  },
});
const { sectorBySlug, readFields } =
  await import('../src/lib/sectors/catalog.ts');
const { structuredFlights, indiaCalendar, publicAirfares } =
  await import('../src/lib/sectors/travel/flights.ts');
const { fingerprint, checkRecord } =
  await import('../src/lib/sectors/provenance.ts');
const sector = sectorBySlug('travel');
const v = { from: 'DEL', to: 'BOM', depart: '2026-12-04', return: '' };
const dataset = (flights) =>
  '<script type="application/ld+json">' +
  JSON.stringify({ '@context': 'https://schema.org', '@graph': flights }) +
  '</script>';
const flight = {
  '@type': 'Flight',
  flightNumber: 'AI123',
  provider: { name: 'Air India' },
  departureAirport: { iataCode: 'DEL' },
  arrivalAirport: { iataCode: 'BOM' },
  departureTime: '2026-12-04T09:10:00+05:30',
  arrivalTime: '2026-12-04T11:15:00+05:30',
  offers: {
    priceCurrency: 'INR',
    price: 7800,
    availability: 'https://schema.org/InStock',
  },
};
test('published fares require an exact airport pair, dated departure, positive price and available offer', () => {
  const sold = {
    ...flight,
    offers: { ...flight.offers, availability: 'https://schema.org/SoldOut' },
  };
  const mismatch = [
    { ...flight, departureAirport: { iataCode: 'HDO' } },
    { ...flight, arrivalAirport: { iataCode: 'NMI' } },
    { ...flight, departureTime: '2026-12-05T09:10:00+05:30' },
    sold,
    { ...flight, offers: { ...flight.offers, price: 'unknown' } },
  ];
  const r = structuredFlights(
    dataset([flight, ...mismatch]),
    'ixigo',
    'https://www.ixigo.com/cheap-flights/example',
    v,
    false,
  );
  assert.equal(r.length, 1);
  assert.equal(r[0].fare.amount, 7800);
  assert.equal(r[0].fare.kind, 'published');
  assert.equal(r[0].carrier.code, 'AI');
});
test('agency booking date governs timezone-crossing departures and excludes return or expired quotes', () => {
  const url = 'https://www.trip.com/flights/a-to-b/';
  const offered = {
    ...flight,
    departureTime: '2026-12-03T23:40:00Z',
    offers: { ...flight.offers, url: url + '?ddate=2026-12-04&flighttype=s' },
  };
  const list = [
    offered,
    {
      ...offered,
      offers: {
        ...offered.offers,
        url: url + '?ddate=2026-12-04&flighttype=r',
      },
    },
    {
      ...offered,
      offers: { ...offered.offers, priceValidUntil: '2001-01-01' },
    },
  ];
  const r = structuredFlights(dataset(list), 'Trip.com', url, v, false);
  assert.equal(r.length, 1);
  assert.equal(r[0].fare.departure, v.depart);
  assert.equal(r[0].links[0].url, offered.offers.url);
});
test('a round-trip total requires both matching airport pairs, dates and a common agency booking link', () => {
  const url = 'https://www.trip.com/flights/a-to-b/',
    booking = url + '?ddate=2026-12-04&rdate=2026-12-12&flighttype=d',
    query = { ...v, return: '2026-12-12' };
  const out = { ...flight, offers: { ...flight.offers, url: booking } },
    back = {
      ...flight,
      flightNumber: 'AI124',
      departureAirport: flight.arrivalAirport,
      arrivalAirport: flight.departureAirport,
      departureTime: '2026-12-12T11:00:00+05:30',
      offers: { url: booking },
    };
  const records = structuredFlights(
    dataset([out, back]),
    'Trip.com',
    url,
    query,
    false,
  );
  assert.equal(records.length, 1);
  assert.equal(records[0].fare.amount, 7800);
  assert.equal(records[0].fare.returnDate, query.return);
  for (const legs of [
    [out],
    [out, { ...back, arrivalAirport: { iataCode: 'HDO' } }],
  ])
    assert.equal(
      structuredFlights(dataset(legs), 'Trip.com', url, query, false).length,
      0,
    );
});
test('short publisher dates cross New Year only with matching year anchor, weekday and route', () => {
  const html =
    dataset([flight]) +
    '<div data-block="daily_fare_table"><p class="df-cheapest-day-summary">2 Jan 2027 (Saturday)</p><table><tbody><tr><td>31 Dec</td><td>Thu</td><td>IndiGo</td><td>₹5,420</td></tr><tr><td>31 Dec</td><td>Sat</td><td>Air India</td><td>₹300</td></tr></tbody></table></div>';
  const d = new JSDOM(html).window.document,
    query = { ...v, depart: '2026-12-31' };
  const r = indiaCalendar(
    d,
    query,
    'https://www.makemytrip.com/flights/route.html',
    false,
  );
  assert.equal(r.length, 1);
  assert.equal(r[0].fare.amount, 5420);
  assert.equal(
    indiaCalendar(
      d,
      { ...query, from: 'HDO' },
      'https://www.makemytrip.com/',
      false,
    ).length,
    0,
  );
});
test('published one-way fares cannot be returned as the price of a round trip', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => {
    throw Error('unexpected');
  });
  const r = await publicAirfares(
    { ...v, return: '2026-12-18' },
    { country: 'IN' },
    { country: 'IN' },
  );
  assert.deepEqual(r.items, []);
  assert.equal(fetch.mock.callCount(), 0);
});
test('network-specific defaults apply to deep links and retain a traveller’s explicit route', () => {
  const rail = sector.modes.find((m) => m.id === 'rail-journeys'),
    ground = sector.modes.find((m) => m.id === 'ground-tickets');
  assert.equal(
    readFields(rail, new URLSearchParams({ network: 'fi' })).from,
    'Helsinki',
  );
  assert.equal(
    readFields(rail, new URLSearchParams({ network: 'india' })).to,
    'Jaipur',
  );
  assert.equal(
    readFields(ground, new URLSearchParams({ network: 'flix', from: 'Vienna' }))
      .from,
    'Vienna',
  );
});
test('source check detects a changed fare and skips directory or synthetic records', () => {
  const [r] = structuredFlights(
    dataset([flight]),
    'ixigo',
    'https://www.ixigo.com/cheap-flights/example',
    v,
    false,
  );
  const hash = fingerprint(r);
  assert.equal(checkRecord({ items: [r] }, r.id, hash).status, 'matched');
  assert.equal(
    checkRecord(
      { items: [{ ...r, fare: { ...r.fare, amount: 9900 } }] },
      r.id,
      hash,
    ).status,
    'changed',
  );
  const directory = { ...r, verifiable: false };
  assert.equal(
    checkRecord({ items: [directory] }, directory.id, fingerprint(directory))
      .status,
    'unavailable',
  );
});
