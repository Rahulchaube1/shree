import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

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

const { sectors, sectorBySlug, readFields } =
  await import('../src/lib/sectors/catalog.ts');
const { desks } = await import('../src/lib/sectors/desks.ts');
const { deepTools } = await import('../src/lib/sectors/deep-tools.ts');
const { bibtexText, recordMarkdown } =
  await import('../src/lib/sectors/types.ts');
const { record } = await import('../src/lib/sectors/source.ts');
const { loanSummary } = await import('../src/lib/sectors/mortgage.ts');

const now = Date.parse('2026-12-06T12:00:00Z');
const mode = (slug, id) => sectorBySlug(slug).modes.find((m) => m.id === id);

test('all 24 sectors expose deepShortcuts that target valid tools and pass readFields validation', () => {
  assert.equal(sectors.length, 24);
  const totalTools = sectors.reduce((n, s) => n + s.modes.length, 0);
  assert.ok(totalTools >= 115, `expected >= 115 tools, got ${totalTools}`);
  for (const s of sectors) {
    const desk = desks[s.slug];
    assert.ok(
      Array.isArray(desk.deepShortcuts) && desk.deepShortcuts.length >= 2,
      `${s.slug} should have at least 2 deepShortcuts`,
    );
    for (const sc of desk.deepShortcuts) {
      const m = s.modes.find((x) => x.id === sc.tool);
      assert.ok(m, `${s.slug}: missing tool ${sc.tool}`);
      const parsed = readFields(m, new URLSearchParams(sc.values), now);
      for (const [k, v] of Object.entries(sc.values)) {
        const f = m.fields.find((x) => x.key === k);
        const expected =
          f?.kind === 'country' ||
          ['region', 'ticker', 'vin', 'area'].includes(k)
            ? v.toUpperCase()
            : v;
        assert.equal(parsed[k], expected, `${s.slug}.${sc.tool}.${k}`);
      }
    }
  }
});

test('new deep tool boundary validators reject invalid VINs, tickers, currencies, state codes and package names', () => {
  assert.throws(() =>
    readFields(
      mode('automotive', 'vin-decoder'),
      new URLSearchParams({ vin: 'SHORTVIN123' }),
      now,
    ),
  );
  assert.throws(() =>
    readFields(
      mode('automotive', 'vin-decoder'),
      new URLSearchParams({ vin: '5YJ3E1EA1PF00000I' }),
      now,
    ),
  );
  assert.equal(
    readFields(
      mode('automotive', 'vin-decoder'),
      new URLSearchParams({ vin: '5yj3e1ea1pf000001' }),
      now,
    ).vin,
    '5YJ3E1EA1PF000001',
  );
  assert.throws(() =>
    readFields(
      mode('business', 'company-financials'),
      new URLSearchParams({ ticker: 'AAPL;DROP' }),
      now,
    ),
  );
  assert.equal(
    readFields(
      mode('business', 'company-financials'),
      new URLSearchParams({ ticker: 'nvda', metric: 'revenue' }),
      now,
    ).ticker,
    'NVDA',
  );
  assert.throws(() =>
    readFields(
      mode('economics', 'fx-history'),
      new URLSearchParams({ base: 'USD', target: 'USD', days: '90' }),
      now,
    ),
  );
  assert.throws(() =>
    readFields(
      mode('weather', 'weather-alerts'),
      new URLSearchParams({ severity: 'all', area: 'CAL' }),
      now,
    ),
  );
  assert.throws(() =>
    readFields(
      mode('developer', 'vuln-scanner'),
      new URLSearchParams({ ecosystem: 'npm', pkg: 'bad pkg!' }),
      now,
    ),
  );
  assert.throws(() =>
    readFields(
      mode('health', 'adverse-events'),
      new URLSearchParams({ q: '' }),
      now,
    ),
  );
});

test('CISA KEV, OSV vulnerability audit, and FDA FAERS adapters structure verified records cleanly', async (t) => {
  t.mock.method(globalThis, 'fetch', async (u) => {
    const url = String(u);
    if (url.includes('known_exploited_vulnerabilities')) {
      return Response.json({
        catalogVersion: '2026.12.06',
        count: 1,
        vulnerabilities: [
          {
            cveID: 'CVE-2026-0001',
            vendorProject: 'Acme',
            product: 'Gateway',
            vulnerabilityName: 'Remote Code Execution',
            dateAdded: '2026-12-01',
            shortDescription: 'Unauthenticated RCE in Gateway.',
            requiredAction: 'Apply patch 2.1.',
            dueDate: '2026-12-22',
            knownRansomwareCampaignUse: 'Known',
            cwes: ['CWE-78'],
          },
        ],
      });
    }
    if (url.includes('api.osv.dev')) {
      return Response.json({
        vulns: [
          {
            id: 'GHSA-demo-1234',
            summary: 'Prototype pollution in demo-pkg',
            aliases: ['CVE-2026-9999'],
            published: '2026-10-05T00:00:00Z',
            database_specific: { severity: 'HIGH' },
            affected: [
              { ranges: [{ events: [{ introduced: '0' }, { fixed: '4.17.22' }] }] },
            ],
          },
        ],
      });
    }
    if (url.includes('api.fda.gov/drug/event')) {
      return Response.json({
        meta: { last_updated: '2026-12-01' },
        results: [
          { term: 'NAUSEA', count: 1200 },
          { term: 'HEADACHE', count: 800 },
        ],
      });
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  const kev = await deepTools['known-exploits']({ ransomware: 'known', q: 'acme' });
  assert.equal(kev.items.length, 1);
  assert.equal(kev.items[0].facts.find((f) => f.label === 'CVE').value, 'CVE-2026-0001');
  assert.match(kev.items[0].url, /nvd\.nist\.gov\/vuln\/detail\/CVE-2026-0001/);

  const osv = await deepTools['vuln-scanner']({ ecosystem: 'npm', pkg: 'lodash' });
  assert.equal(osv.items.length, 1);
  assert.equal(osv.items[0].facts.find((f) => f.label === 'Fixed in').value, '4.17.22');
  assert.equal(osv.items[0].facts.find((f) => f.label === 'Severity').value, 'HIGH');

  const faers = await deepTools['adverse-events']({ q: 'ibuprofen' });
  assert.equal(faers.items.length, 2);
  assert.equal(faers.items[0].title, 'NAUSEA');
  assert.equal(faers.items[0].facts.find((f) => f.label === 'Share of top reactions').value, '60.0%');
});

test('SEC XBRL company-financials, arXiv preprints, and NHTSA VIN decoder return charts, citations and decoded specs', async (t) => {
  t.mock.method(globalThis, 'fetch', async (u) => {
    const url = String(u);
    if (url.includes('company_tickers.json')) {
      return Response.json({
        '0': { cik_str: 320193, ticker: 'AAPL', title: 'Apple Inc.' },
      });
    }
    if (url.includes('CIK0000320193.json')) {
      return Response.json({
        cik: 320193,
        entityName: 'Apple Inc.',
        facts: {
          'us-gaap': {
            RevenueFromContractWithCustomerExcludingAssessedTax: {
              units: {
                USD: [
                  { form: '10-K', fp: 'FY', end: '2024-09-28', filed: '2024-11-01', val: 391035000000, accn: '0000320193-24-000123' },
                  { form: '10-K', fp: 'FY', end: '2025-09-27', filed: '2025-11-01', val: 416000000000, accn: '0000320193-25-000123' },
                ],
              },
            },
          },
        },
      });
    }
    if (url.includes('export.arxiv.org')) {
      return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>
        <feed xmlns="http://www.w3.org/2005/Atom">
          <entry>
            <id>https://arxiv.org/abs/2612.01234v1</id>
            <updated>2026-12-05T00:00:00Z</updated>
            <published>2026-12-04T00:00:00Z</published>
            <title>Fast Quantum Decoding</title>
            <summary>A concise abstract on error correction.</summary>
            <author><name>Ada Lovelace</name></author>
            <category term="quant-ph"/>
            <link title="pdf" href="https://arxiv.org/pdf/2612.01234v1" rel="related" type="application/pdf"/>
          </entry>
        </feed>`,
      );
    }
    if (url.includes('DecodeVinValues')) {
      return Response.json({
        Results: [
          {
            ModelYear: '2023',
            Make: 'TESLA',
            Model: 'Model 3',
            Trim: 'Long Range',
            Manufacturer: 'TESLA, INC.',
            BodyClass: 'Sedan/Saloon',
            FuelTypePrimary: 'Electric',
            PlantCity: 'FREMONT',
            PlantCountry: 'UNITED STATES (USA)',
          },
        ],
      });
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  const fin = await deepTools['company-financials']({ ticker: 'AAPL', metric: 'revenue' });
  assert.equal(fin.items.length, 2);
  assert.equal(fin.series.points.length, 2);
  assert.equal(fin.series.points[1].value, 416);

  const arxiv = await deepTools.preprints({ q: 'quantum', category: 'quant-ph', sort: 'recent' });
  assert.equal(arxiv.items.length, 1);
  assert.equal(arxiv.items[0].citation.doi, '10.48550/arXiv.2612.01234');
  assert.equal(arxiv.items[0].links[0].url, 'https://arxiv.org/pdf/2612.01234v1');

  const vin = await deepTools['vin-decoder']({ vin: '5YJ3E1EA1PF000001' });
  assert.equal(vin.items.length, 1);
  assert.match(vin.items[0].title, /2023 TESLA Model 3/);
  assert.equal(vin.items[0].facts.find((f) => f.label === 'Primary fuel').value, 'Electric');
});

test('BibTeX export, Markdown summary, and mortgage loanSummary compute accurate output', () => {
  const item = record(
    'arXiv',
    'Quantum Decoding',
    'https://arxiv.org/abs/2612.01234v1',
    { 'arXiv ID': '2612.01234v1' },
    {
      date: '2026-12-04',
      dateLabel: 'Submitted',
      citation: {
        doi: '10.48550/arXiv.2612.01234',
        authors: ['Ada Lovelace', 'Alan Turing'],
        year: '2026',
        journal: 'arXiv preprint 2612.01234v1',
      },
    },
  );
  const bib = bibtexText(item);
  assert.match(bib, /@article\{ada2026_/);
  assert.match(bib, /author = \{Ada Lovelace and Alan Turing\}/);
  assert.match(bib, /doi = \{10\.48550\/arXiv\.2612\.01234\}/);

  const md = recordMarkdown(item);
  assert.match(md, /### Quantum Decoding/);
  assert.match(md, /\*\*Source:\*\* arXiv/);
  assert.match(md, /- \*\*arXiv ID:\*\* 2612\.01234v1/);

  const loan = loanSummary(300000, 6, 30);
  assert.ok(loan);
  assert.equal(loan.monthly.toFixed(2), '1798.65');
  assert.ok(loan.totalInterest > 340000);
});
