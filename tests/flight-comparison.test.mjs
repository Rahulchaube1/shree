import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { JSDOM } from 'jsdom';
registerHooks({
  resolve(s, c, next) {
    return next(
      c.parentURL?.includes('/src/lib/sectors/') && /^(?:\.\.?\/)+[\w/-]+$/.test(s)
        ? s + '.ts'
        : s,
      c,
    );
  },
});
const { indexedFares, easyFares, makeFares } =
  await import('../src/lib/sectors/travel/flight-sources.ts');
const { compareFares, itineraryKey } =
  await import('../src/lib/sectors/travel/compare.ts');
const { partnerOptions, partnerFares } =
  await import('../src/lib/sectors/travel/partner-fares.ts');
const { nearby } = await import('../src/lib/sectors/travel/arrival.ts');
const { places } = await import('../src/lib/sectors/places.ts');
const v = { from: 'DEL', to: 'BOM', depart: '2099-01-05', return: '' };
const html = (s) => new JSDOM(s).window.document;
const sky = 'https://www.skyscanner.co.in/routes/del/bom/';
const url = 'https://www.easemytrip.com/flights/delhi-del-to-mumbai-bom/';
const card = (path, query = 'currency=INR', amount = '₹ 3,500') =>
  '<a data-testid="dealCard_1" href="/transport/flights/' +
  path +
  '?' +
  query +
  '"><div data-testid="deal-main-block">DEL - BOM with Akasa Air<span data-testid="flight-leg">Direct</span><span data-testid="deal-price-button">from ' +
  amount +
  '</span></div></a>';
test('comparison cards match airports, both dates, currency and trip type before quoting', () => {
  const d = html(
    [
      card('DEL/BOM/20990105'),
      card('DEL/BOM/20990106'),
      card('DEL/BLR/20990105'),
      card('DEL/BOM/20990105', 'currency=GBP'),
      card('DEL/BOM/20990105/20990109'),
    ].join(''),
  );
  const offers = indexedFares(d, v, sky, false);
  assert.equal(offers.length, 1);
  assert.equal(offers[0].fare.amount, 3500);
  assert.equal(offers[0].carrier.code, 'QP');
  assert.equal(offers[0].flight.outbound.stops, 0);
  assert.equal(
    indexedFares(d, { ...v, return: '2099-01-09' }, sky, false).length,
    1,
  );
  assert.equal(
    indexedFares(d, { ...v, return: '2099-01-10' }, sky, false).length,
    0,
  );
  assert.equal(indexedFares(d, v, sky, true).length, 2);
});
const easeCard = (flight, time, price) =>
  "<div data-legs='" +
  JSON.stringify([
    {
      org: 'DEL',
      dest: 'BOM',
      airCode: 'QP',
      fltNum: flight,
      depDT: 'Mon-05Jan2099',
      depTM: time,
      arrDT: 'Mon-05Jan2099',
      arrTM: '17:45',
      fareCls: 'X',
    },
  ]) +
  '\' data-depairport="DEL" data-arrairport="BOM" data-depdate="Mon-05Jan2099" data-stops="0" data-duration="02h 10m" data-airline="QP" data-price="' +
  price +
  '">₹ ' +
  price +
  '</div>';
test('every distinct priced option is accessible beyond the old cutoff, with deduplicated rows and source counts', async (t) => {
  const text = Array.from({ length: 55 }, (_, i) =>
    easeCard(String(100 + i), '15:35', 3000 + i),
  ).join('');
  t.mock.method(globalThis, 'fetch', async (input) => {
    const u = new URL(input);
    if (u.hostname === 'raw.githubusercontent.com')
      return Response.json({
        DEL: {
          city: 'Delhi',
          iata: 'DEL',
          country: 'IN',
          lat: 28.5,
          lon: 77.1,
        },
        BOM: { city: 'Mumbai', iata: 'BOM', country: 'IN', lat: 19, lon: 72.8 },
      });
    if (u.hostname === 'ourairports.com')
      return new Response(
        'iata_code,scheduled_service,iso_country,latitude_deg,longitude_deg',
      );
    if (u.hostname === 'www.easemytrip.com')
      return new Response(text + easeCard('100', '15:35', 3000));
    if (u.hostname === 'www.skyscanner.co.in')
      return new Response(card('DEL/BOM/20990105'));
    return new Response('<html></html>');
  });
  const results = await places.flights(v),
    quotes = results.items.filter((p) => p.fare);
  assert.equal(quotes.length, 56);
  assert.equal(
    results.fareSources.find((s) => s.name === 'EaseMyTrip').count,
    55,
  );
  assert.equal(
    results.fareSources.find((s) => s.name === 'Skyscanner').status,
    'returned',
  );
  const limited = compareFares(quotes, {
    unit: 'INR',
    budgetMin: '3020',
    budgetMax: '3030',
    seller: 'EaseMyTrip',
    stops: '0',
    departTime: '2',
    order: 'high',
  });
  assert.equal(limited.length, 11);
  assert.equal(limited[0].fare.amount, 3030);
  assert.equal(limited[0].flight.outbound.minutes, 130);
  assert.equal(compareFares(quotes, { unit: 'EUR' }).length, 0);
  assert.equal(
    compareFares(quotes, { unit: 'INR', pricing: 'quote' }).length,
    0,
  );
  assert.ok(itineraryKey(limited[0]));
  assert.equal(
    itineraryKey(quotes.find((p) => p.source === 'Skyscanner')),
    undefined,
  );
  assert.deepEqual(
    easyFares(html(text), { ...v, return: '2099-01-08' }, url, false),
    [],
  );
});
test('fare brands retain reported baggage and prices for the actual departure', () => {
  const key = 'DEL$BOM$2099-01-05 13:40$QP-1807';
  const listing = {
    flightSearchParams: {
      tripType: 'O',
      cabinClass: 'E',
      numAdult: 1,
      numChildren: 0,
      numInfant: 0,
    },
    journeyMap: {
      data: {
        [key]: {
          depCityCd: 'DEL',
          arrCityCd: 'BOM',
          duration: { h: '2', m: '10' },
          stops: 0,
          flightDetail: {
            legList: [
              {
                legID: 'QP-1807',
                depart: { date: 'Mon, 5 Jan 99', time: '13:40' },
                arrival: { date: 'Mon, 5 Jan 99', time: '15:50' },
              },
            ],
          },
        },
      },
    },
    clusterData: {
      filteredJourneys: [
        {
          journeyKeys: [key],
          airlineCodes: ['QP'],
          simpleAirlineHeading: { nm: 'Akasa Air' },
          collapsedMultiFare: {
            fareList: [
              {
                fareID: '1',
                title: 'Saver',
                fare: 5000,
                finalFare: '₹ 5,000',
                services: [
                  { serviceID: 'CHECKIN_BAGGAGE_ALLOWANCE', text: '15 kg' },
                ],
              },
              { fareID: '2', title: 'Flexi', fare: 6500, finalFare: '₹ 6,500' },
              { fareID: '3', title: 'Invalid', fare: 4, finalFare: '₹ 8,000' },
            ],
          },
        },
      ],
    },
  };
  const d = html(
    '<script id="__NEXT_DATA__" type="application/json">' +
      JSON.stringify({
        props: { pageProps: { data: { state: { listing } } } },
      }) +
      '</script>',
  );
  const offers = makeFares(
    d,
    v,
    'https://www.makemytrip.com/flights/route',
    false,
  );
  assert.equal(offers.length, 2);
  assert.notEqual(offers[0].id, offers[1].id);
  assert.equal(itineraryKey(offers[0]), itineraryKey(offers[1]));
  assert.equal(compareFares(offers, { unit: 'INR', bag: 'rules' }).length, 1);
  assert.equal(
    makeFares(d, { ...v, depart: '2099-01-06' }, url, false).length,
    0,
  );
});
test('partner itineraries price the full trip and preserve actual seller names and supported units', async (t) => {
  const dep = { year: 2099, month: 1, day: 5, hour: 9, minute: 15 };
  const leg = {
    originPlaceId: 'd',
    destinationPlaceId: 'b',
    departureDateTime: dep,
    stopCount: 0,
    marketingCarrierIds: ['qp'],
    segmentIds: [],
  };
  const choice = {
    id: '1',
    price: { amount: '3500500', unit: 'PRICE_UNIT_MILLI' },
    items: [{ agentId: 'a', deepLink: 'https://example.com/book' }],
  };
  const r = {
    places: { d: { iata: 'DEL' }, b: { iata: 'BOM' } },
    legs: { out: leg },
    carriers: { qp: { name: 'Akasa Air', iata: 'QP' } },
    agents: { a: { name: 'Supplier A' } },
    itineraries: {
      one: {
        legIds: ['out'],
        pricingOptions: [
          choice,
          { ...choice, items: [...choice.items, ...choice.items] },
        ],
      },
    },
  };
  const options = partnerOptions(r, v);
  assert.equal(options.length, 1);
  assert.equal(options[0].fare.amount, 3500.5);
  assert.equal(options[0].fare.kind, 'quote');
  assert.equal(options[0].fare.seller, 'Supplier A');
  assert.equal(partnerOptions(r, { ...v, return: '2099-01-08' }).length, 0);
  const prior = process.env.SKYSCANNER_API_KEY;
  process.env.SKYSCANNER_API_KEY = 'local-fixture';
  t.after(() => {
    if (prior === undefined) delete process.env.SKYSCANNER_API_KEY;
    else process.env.SKYSCANNER_API_KEY = prior;
  });
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    assert.equal(init.headers['x-api-key'], 'local-fixture');
    if (String(input).endsWith('/create')) {
      const q = JSON.parse(init.body).query;
      assert.equal(q.queryLegs[0].originPlaceId.iata, 'DEL');
      assert.equal(q.currency, 'INR');
      return Response.json({
        sessionToken: 'fixture',
        status: 'RESULT_STATUS_INCOMPLETE',
        content: { results: { ...r, itineraries: {} } },
      });
    }
    return Response.json({
      status: 'RESULT_STATUS_COMPLETE',
      content: { results: { itineraries: r.itineraries } },
    });
  });
  const complete = await partnerFares(v);
  assert.equal(complete.source.status, 'returned');
  assert.equal(complete.items.length, 1);
});
test('nearby airports require scheduled service and geographic proximity, and preserve quoted names', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(
        'iata_code,ident,name,iso_country,scheduled_service,latitude_deg,longitude_deg,municipality\r\nHND,RJTT,"Tokyo, Haneda",JP,yes,35.5,139.8,Tokyo\r\nXXX,RJXX,Military,JP,no,35.4,139.7,Tokyo\r\nKIX,RJBB,Kansai,JP,yes,34.43,135.24,Osaka',
      ),
  );
  const hits = await nearby('JP', 35.68, 139.69);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].name, 'Tokyo, Haneda');
  assert.ok(hits[0].km > 0);
  assert.equal((await nearby('JP', 35.68, 139.69, 'HND')).length, 0);
});

test('the destination directory requires the requested origin and keeps route estimates separate from dated fares', async () => {
  const { network, originDeals } =
    await import('../src/lib/sectors/travel/explore.ts');
  const source = 'https://www.flightsfrom.com/DEL/destinations';
  const d = html(
    '<link rel="canonical" href="' +
      source +
      '"><li class="map-left-item" data-airlines="QP,6E" data-coordinates="19,72" data-minutes="135" data-country="India"><span class="map-left-item__iata">BOM</span><span class="map-left-item__city">Mumbai</span></li>',
  );
  assert.equal(network(d, 'DEL', source)[0].route.minutes, 135);
  assert.equal(network(d, 'BLR', source).length, 0);
  const deals = originDeals(
    html(
      [
        card('DEL/BOM/20990105/20990109'),
        card('BLR/BOM/20990105'),
        card('DEL/BOM/20010101'),
        card('DEL/BOM/20990105/20990109'),
      ].join(''),
    ),
    'DEL',
    'https://www.skyscanner.co.in/flights-from/del/',
    '2098-12-30',
  );
  assert.equal(deals.length, 1);
  assert.equal(deals[0].back, '2099-01-09');
  assert.equal(deals[0].source, 'Skyscanner');
});
test('explore matches round trips, party, budget and both leg stop counts, using dated exchange rates', async () => {
  const { fitsFare, conversion } =
    await import('../src/lib/sectors/travel/explore-types.ts');
  const q = {
    kind: 'return',
    timing: 'specific',
    depart: '2099-01-05',
    back: '2099-01-12',
    adults: '1',
    ages: '',
    cabin: 'economy',
    money: 'INR',
    budget: '10000',
    stops: '0',
  };
  const f = {
    from: 'DEL',
    to: 'LHR',
    depart: q.depart,
    back: q.back,
    unit: 'GBP',
    amount: 80,
    stops: 0,
    returnStops: 0,
  };
  const fx = { GBP: 0.8, INR: 90 };
  assert.equal(conversion(80, 'GBP', 'INR', fx), 9000);
  assert.equal(conversion(10, 'AAA', 'INR', fx), undefined);
  assert.equal(fitsFare(f, q, fx), true);
  assert.equal(fitsFare(f, { ...q, adults: '2' }, fx), false);
  assert.equal(fitsFare(f, { ...q, cabin: 'first' }, fx), false);
  assert.equal(fitsFare(f, { ...q, budget: '8000' }, fx), false);
  assert.equal(fitsFare({ ...f, returnStops: undefined }, q, fx), false);
  assert.equal(fitsFare({ ...f, back: undefined }, q, fx), false);
  assert.equal(
    fitsFare(
      f,
      { ...q, timing: 'flexible', month: '2099-01', length: 'week' },
      fx,
    ),
    true,
  );
  assert.equal(
    fitsFare(f, { ...q, timing: 'flexible', length: 'fortnight' }, fx),
    false,
  );
});
test('flight parties validate child ages and never expose one-adult public prices for a group or premium cabin', async (t) => {
  const { sectorBySlug, readFields } =
    await import('../src/lib/sectors/catalog.ts');
  const m = sectorBySlug('travel').modes.find((m) => m.id === 'flights');
  const valid = { ...v, adults: '2', ages: '0, 5', cabin: 'business' };
  assert.equal(readFields(m, new URLSearchParams(valid)).ages, '0,5');
  for (const invalid of [
    { ages: '18' },
    { adults: '1', ages: '0,0' },
    { adults: '8', ages: '7,8' },
  ])
    assert.throws(() =>
      readFields(m, new URLSearchParams({ ...valid, ...invalid })),
    );
  const seen = [];
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input);
    seen.push(url.hostname);
    if (url.hostname === 'raw.githubusercontent.com')
      return Response.json({
        DEL: {
          city: 'Delhi',
          iata: 'DEL',
          country: 'IN',
          lat: 28.5,
          lon: 77.1,
        },
        BOM: { city: 'Mumbai', iata: 'BOM', country: 'IN', lat: 19, lon: 72.8 },
      });
    if (url.hostname === 'ourairports.com')
      return new Response(
        'iata_code,scheduled_service,iso_country,latitude_deg,longitude_deg',
      );
    return new Response('<html></html>');
  });
  const r = await places.flights(valid);
  assert.ok(!r.items.some((p) => p.fare));
  assert.ok(!seen.includes('www.skyscanner.co.in'));
  assert.ok(!seen.includes('www.makemytrip.com'));
  assert.ok(
    r.resources.some(
      (l) =>
        l.url.includes('adultsv2=2') && l.url.includes('cabinclass=business'),
    ),
  );
});
