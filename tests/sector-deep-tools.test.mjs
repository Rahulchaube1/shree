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

test('all 24 sectors expose researched painSolutions, valid tool targets, benchmark authorities and verification checklists', async () => {
  const { sectorIntelligence } =
    await import('../src/lib/sectors/intelligence.ts');
  for (const s of sectors) {
    const intel = sectorIntelligence[s.slug];
    assert.ok(intel, `missing sectorIntelligence for ${s.slug}`);
    assert.equal(
      intel.painSolutions.length,
      3,
      `${s.slug} should have 3 painSolutions`,
    );
    assert.ok(
      intel.benchmarks.length >= 2,
      `${s.slug} should have >= 2 benchmark authorities`,
    );
    assert.ok(
      intel.verifyChecklist.length >= 3,
      `${s.slug} should have >= 3 verification rules`,
    );
    for (const ps of intel.painSolutions) {
      const m = s.modes.find((x) => x.id === ps.tool);
      assert.ok(m, `${s.slug}: painSolution references missing tool ${ps.tool}`);
      if (ps.values) {
        readFields(m, new URLSearchParams(ps.values), now);
      }
    }
    for (const b of intel.benchmarks) {
      assert.match(b.url, /^https:\/\//);
    }
  }
});

test('source trust classification grants verified marks strictly to official/institutional domains and never to unverified or community sites', async () => {
  const { classifySource, faviconUrl } =
    await import('../src/lib/sectors/trust.ts');

  const fda = classifySource('https://api.fda.gov/drug/enforcement.json', 'US FDA');
  assert.equal(fda.tier, 'official');
  assert.equal(fda.verified, true);
  assert.equal(fda.badge, 'Verified official');

  const sec = classifySource('https://www.sec.gov/edgar/browse/?CIK=0000320193', 'US SEC EDGAR');
  assert.equal(sec.tier, 'official');
  assert.equal(sec.verified, true);

  const osv = classifySource('https://osv.dev/vulnerability/GHSA-1', 'OSV.dev · OpenSSF');
  assert.equal(osv.tier, 'institutional');
  assert.equal(osv.verified, true);

  const osm = classifySource('https://www.openstreetmap.org/node/1', 'OpenStreetMap');
  assert.equal(osm.tier, 'community');
  assert.equal(osm.verified, false);

  const unknown = classifySource('https://random-blog.example.com/post', 'Random Blog');
  assert.equal(unknown.tier, 'community');
  assert.equal(unknown.verified, false);

  assert.match(
    faviconUrl('fda.gov'),
    /^https:\/\/s2\.googleusercontent\.com\/s2\/favicons\?domain=fda\.gov&sz=64$/,
  );
  assert.equal(faviconUrl('javascript:alert(1)'), '');
});

test('interactive domain calculators compute accurate scientific, financial, legal and engineering outputs', async () => {
  const calc = await import('../src/lib/sectors/calculators.ts');

  const health = calc.calcHealthMetrics(70, 175, 90);
  assert.equal(health.bmi.toFixed(1), '22.9');
  assert.equal(health.glucoseMmol.toFixed(2), '4.99');

  const ai = calc.calcAiInfra(70, 4, 100, 1.5);
  assert.equal(ai.weightsGb, 35);
  assert.equal(ai.monthlyApiUsd, 150);

  const deadline = calc.calcLegalDeadline('2026-12-04', 2, true); // Fri + 2 business days = Tue
  assert.equal(deadline.deadline, '2026-12-08');

  const real = calc.calcEconomicsReal(10000, 5, 2.5, 10);
  assert.equal(real.realRate.toFixed(2), '2.44');

  const heat = calc.calcWeatherComfort(34, 70, 10);
  assert.equal(heat.mode, 'Heat index');
  assert.ok(heat.feelsLikeC > 40);

  const chill = calc.calcWeatherComfort(0, 60, 25);
  assert.equal(chill.mode, 'Wind chill');
  assert.ok(chill.feelsLikeC < -5);

  const agro = calc.calcAgroIrrigation(5, 1.1, 1, 2);
  assert.equal(agro.netIrrigationMm.toFixed(1), '4.5');
  assert.equal(agro.cubicMetersPerDay, 90);

  const iss = calc.calcOrbitalMechanics(408);
  assert.ok(iss.orbitalSpeedKmS > 7.6 && iss.orbitalSpeedKmS < 7.75);
  assert.ok(iss.periodMin > 92 && iss.periodMin < 93.5);

  const cidr = calc.calcCidrSubnet('10.24.0.0/22');
  assert.equal(cidr.network, '10.24.0.0');
  assert.equal(cidr.broadcast, '10.24.3.255');
  assert.equal(cidr.usableHosts, 1022);
  assert.equal(calc.calcCidrSubnet('999.0.0.1/24'), null);

  assert.equal(calc.calcSampleSize('95', 5, 0), 385);
});

test('all 24 sectors expose sectorPlaybooks with valid workflow tool targets, glossary entries and Qknows deep briefing prompts', async () => {
  const { sectorPlaybooks } = await import('../src/lib/sectors/playbooks.ts');
  const totalTools = sectors.reduce((n, s) => n + s.modes.length, 0);
  assert.ok(totalTools >= 126, `expected >= 126 tools after Round 3, got ${totalTools}`);

  for (const s of sectors) {
    const pb = sectorPlaybooks[s.slug];
    assert.ok(pb, `missing sectorPlaybooks for ${s.slug}`);
    assert.ok(
      pb.workflows.length >= 2,
      `${s.slug} should have >= 2 analyst workflows`,
    );
    assert.ok(
      pb.glossary.length >= 5,
      `${s.slug} should have >= 5 glossary definitions`,
    );
    assert.ok(
      pb.aiPrompts.length >= 3,
      `${s.slug} should have >= 3 Qknows deep briefing prompts`,
    );
    for (const wf of pb.workflows) {
      assert.ok(wf.steps.length >= 2, `${s.slug}.${wf.name} should have >= 2 steps`);
      for (const step of wf.steps) {
        const m = s.modes.find((x) => x.id === step.tool);
        assert.ok(
          m,
          `${s.slug}: playbook "${wf.name}" references missing tool "${step.tool}"`,
        );
        if (step.values) {
          readFields(m, new URLSearchParams(step.values), now);
        }
      }
    }
    for (const g of pb.glossary) {
      assert.ok(g.term.length >= 2 && g.meaning.length >= 15);
    }
    for (const p of pb.aiPrompts) {
      assert.ok(p.label.length >= 3 && p.prompt.length >= 20);
    }
  }
});

test('Round 3 adapters (FDA shortages, NIST NVD, SEC EFTS, IMF WEO, GloFAS flood, npm trends, World Bank projects, UN SDGs) format verified records cleanly', async (t) => {
  t.mock.method(globalThis, 'fetch', async (u) => {
    const url = String(u);
    if (url.includes('api.fda.gov/drug/shortages')) {
      return Response.json({
        results: [
          {
            generic_name: 'Amoxicillin',
            status: 'Current',
            company_name: 'Sandoz',
            therapeutic_category: ['Anti-Infective'],
            dosage_form: 'Capsule',
            package_ndc: '0781-2020-01',
            availability: 'Limited',
            update_date: '2026-12-02',
            shortage_reason: 'Demand increase',
          },
        ],
      });
    }
    if (url.includes('services.nvd.nist.gov/rest/json/cves')) {
      return Response.json({
        totalResults: 1,
        vulnerabilities: [
          {
            cve: {
              id: 'CVE-2026-4242',
              published: '2026-12-01T10:00:00Z',
              vulnStatus: 'Analyzed',
              descriptions: [{ lang: 'en', value: 'Memory corruption in parser.' }],
              metrics: {
                cvssMetricV31: [
                  { cvssData: { baseSeverity: 'CRITICAL', baseScore: 9.8, attackVector: 'NETWORK' } },
                ],
              },
            },
          },
        ],
      });
    }
    if (url.includes('efts.sec.gov/LATEST/search-index')) {
      return Response.json({
        hits: {
          total: { value: 12 },
          hits: [
            {
              _id: '0000320193-26-000001:aapl-20260926.htm',
              _source: {
                ciks: ['0000320193'],
                adsh: '0000320193-26-000001',
                display_names: ['Apple Inc. (AAPL)'],
                form: '10-K',
                file_date: '2026-11-01',
                period_ending: '2026-09-26',
                biz_states: ['CA'],
              },
            },
          ],
        },
      });
    }
    if (url.includes('imf.org/external/datamapper/api/v1/NGDP_RPCH/USA')) {
      return Response.json({
        values: {
          NGDP_RPCH: {
            USA: { '2024': 2.8, '2025': 2.2, '2026': 2.1 },
          },
        },
      });
    }
    if (url.includes('geocoding-api.open-meteo.com')) {
      return Response.json({
        results: [
          {
            name: 'London',
            latitude: 51.5,
            longitude: -0.12,
            country: 'UK',
            country_code: 'GB',
          },
        ],
      });
    }
    if (url.includes('flood-api.open-meteo.com/v1/flood')) {
      return Response.json({
        daily: {
          time: ['2026-12-06', '2026-12-07'],
          river_discharge: [140.5, 165.0],
          river_discharge_mean: [120.0, 125.0],
          river_discharge_max: [210.0, 230.0],
        },
      });
    }
    if (url.includes('api.npmjs.org/downloads/range/last-month/react')) {
      return Response.json({
        package: 'react',
        downloads: [
          { day: '2026-12-04', downloads: 3500000 },
          { day: '2026-12-05', downloads: 3600000 },
        ],
      });
    }
    if (url.includes('search.worldbank.org/api/v2/projects')) {
      return Response.json({
        projects: {
          P123456: {
            id: 'P123456',
            project_name: 'Clean Grid Modernization',
            countryshortname: 'India',
            regionname: 'South Asia',
            projectstatusdisplay: 'Active',
            curr_total_commitment: '250',
            lendinginstr: 'Investment Project Financing',
            boardapprovaldate: '2026-06-15T00:00:00Z',
          },
        },
      });
    }
    if (url.includes('unstats.un.org/sdgapi/v1/sdg/Goal/List')) {
      return Response.json([
        { code: '13', title: 'Climate Action', description: 'Take urgent action to combat climate change.' },
      ]);
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  const shortages = await deepTools['drug-shortages']({ status: 'Current', q: 'amoxicillin' });
  assert.equal(shortages.items.length, 1);
  assert.equal(shortages.items[0].facts.find((f) => f.label === 'Status').value, 'Current');

  const nvd = await deepTools['nvd-cves']({ q: 'parser', severity: 'CRITICAL' });
  assert.equal(nvd.items[0].title, 'CVE-2026-4242');
  assert.equal(nvd.items[0].facts.find((f) => f.label === 'CVSS score').value, '9.8');

  const efts = await deepTools['sec-fulltext']({ q: 'tariffs', form: '10-K' });
  assert.equal(efts.items.length, 1);
  assert.match(efts.items[0].url, /sec\.gov\/Archives\/edgar\/data\/320193/);

  const imf = await deepTools['imf-outlook']({ country3: 'USA', indicator: 'NGDP_RPCH' });
  assert.equal(imf.series.points.length, 3);
  assert.equal(imf.series.points[2].value, 2.1);

  const river = await deepTools['river-discharge']({ place: 'London', region: 'GB' });
  assert.equal(river.series.points.length, 2);
  assert.equal(river.items[0].facts.find((f) => f.label === 'Relative flow').value, '117% of ensemble mean');

  const npm = await deepTools['npm-trends']({ pkg: 'react' });
  assert.equal(npm.series.points.length, 2);
  assert.match(npm.notice, /7,100,000/);

  const wb = await deepTools['worldbank-projects']({ q: 'grid' });
  assert.equal(wb.items[0].facts.find((f) => f.label === 'Total commitment').value, '$250M');

  const sdg = await deepTools['un-sdgs']({ q: 'climate' });
  assert.equal(sdg.items.length, 1);
  assert.equal(sdg.items[0].title, 'SDG 13 · Climate Action');

  const { classifySource } = await import('../src/lib/sectors/trust.ts');
  assert.equal(classifySource('https://www.who.int/data/gho', 'World Health Organization').verified, true);
  assert.equal(classifySource('https://www.imf.org/external/datamapper', 'IMF World Economic Outlook').verified, true);
  assert.equal(classifySource('https://nvd.nist.gov/vuln/detail/CVE-2026-4242', 'US NIST NVD').verified, true);
  assert.equal(classifySource('https://news.ycombinator.com/item?id=1', 'Hacker News').verified, false);
});

