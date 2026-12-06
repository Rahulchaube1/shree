export type PainSolution = {
  pain: string;
  solution: string;
  tool: string;
  actionLabel: string;
  values?: Record<string, string>;
};

export type BenchmarkOrg = {
  name: string;
  url: string;
  role: string;
  highlight: string;
};

export type SectorIntelligenceData = {
  tagline: string;
  painSolutions: PainSolution[];
  benchmarks: BenchmarkOrg[];
  verifyChecklist: string[];
};

export const sectorIntelligence: Record<string, SectorIntelligenceData> = {
  health: {
    tagline:
      'Cutting through medical misinformation with primary drug labels, FAERS safety signals, recalls and registered trial protocols.',
    painSolutions: [
      {
        pain: 'Patients and clinicians struggle to separate anecdotal side-effect rumors from real post-market drug safety signals.',
        solution:
          'Cross-check manufacturer FDA labels with live FAERS MedDRA adverse reaction counts and Class I recall lot codes.',
        tool: 'adverse-events',
        actionLabel: 'Inspect FAERS safety signals',
        values: { q: 'ibuprofen' },
      },
      {
        pain: 'Finding active, legitimately recruiting clinical trials by condition and phase is fragmented across hospital sites.',
        solution:
          'Query ClinicalTrials.gov directly with recruitment status filters, sponsor metadata and official protocol identifiers.',
        tool: 'trials',
        actionLabel: 'Search recruiting trials',
        values: { q: 'asthma', status: 'RECRUITING' },
      },
      {
        pain: 'Medical device and prescription recalls often go unnoticed until after harm occurs.',
        solution:
          'Monitor weekly US FDA drug and medical device enforcement reports with classification, firm and affected lot codes.',
        tool: 'device-recalls',
        actionLabel: 'Check medical device recalls',
        values: { risk: 'Class I' },
      },
    ],
    benchmarks: [
      {
        name: 'US FDA openFDA',
        url: 'https://open.fda.gov/',
        role: 'Primary regulator',
        highlight: 'Official drug labels, FAERS adverse events & device/drug enforcement.',
      },
      {
        name: 'ClinicalTrials.gov (NIH)',
        url: 'https://clinicaltrials.gov/',
        role: 'Trial registry',
        highlight: 'Global registry of interventional & observational medical studies.',
      },
      {
        name: 'MedlinePlus (NLM)',
        url: 'https://medlineplus.gov/',
        role: 'Clinical reference',
        highlight: 'Evidence-reviewed plain-language condition & treatment guides.',
      },
      {
        name: 'World Health Organization',
        url: 'https://www.who.int/',
        role: 'Global health authority',
        highlight: 'International disease guidance, ICD standards & outbreak alerts.',
      },
    ],
    verifyChecklist: [
      'Match exact lot numbers and expiration dates on FDA recall notices before discontinuing prescribed therapy.',
      'FAERS adverse-event counts reflect submitted reports and do not establish causal incidence rates.',
      'Check ClinicalTrials.gov last-verified dates and recruitment criteria before relying on trial status.',
    ],
  },

  technology: {
    tagline:
      'Navigating rapid AI model churn and zero-day supply-chain threats with authoritative exploit feeds, datasets and release notes.',
    painSolutions: [
      {
        pain: 'CVE volume has surged while exploit windows shrink below patch cycles, causing severe alert fatigue.',
        solution:
          'Prioritize remediation with the US CISA Known Exploited Vulnerabilities (KEV) catalog filtered by active ransomware use.',
        tool: 'known-exploits',
        actionLabel: 'Triage CISA KEV exploits',
        values: { ransomware: 'known' },
      },
      {
        pain: 'AI teams waste weeks hunting for licensed, uncontaminated evaluation benchmarks and open weights.',
        solution:
          'Search Hugging Face models and datasets with download velocity, licence tags, gating status and task categories.',
        tool: 'ai-datasets',
        actionLabel: 'Explore AI datasets',
        values: { q: 'reasoning', sort: 'downloads' },
      },
      {
        pain: 'Breaking framework upgrades slip into production when prerelease vs stable changelogs are missed.',
        solution:
          'Read maintainer-published GitHub release notes directly with stable vs prerelease channel filtering.',
        tool: 'release-notes',
        actionLabel: 'Check stable releases',
        values: { project: 'pytorch/pytorch', channel: 'stable' },
      },
    ],
    benchmarks: [
      {
        name: 'US CISA KEV Catalog',
        url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
        role: 'Cybersecurity authority',
        highlight: 'Confirmed actively exploited CVEs with federal remediation deadlines.',
      },
      {
        name: 'Hugging Face Hub',
        url: 'https://huggingface.co/',
        role: 'Open AI registry',
        highlight: 'Primary hub for open model weights, model cards & ML datasets.',
      },
      {
        name: 'OWASP GenAI Security',
        url: 'https://owasp.org/projects/top-10-for-large-language-model-applications',
        role: 'Security standard',
        highlight: 'Top 10 LLM & agentic AI vulnerability guidance.',
      },
      {
        name: 'GitHub Releases',
        url: 'https://github.com/',
        role: 'Maintainer source',
        highlight: 'Canonical release artifacts, migration notes & version tags.',
      },
    ],
    verifyChecklist: [
      'Confirm whether a vulnerability is actively exploited (CISA KEV) versus theoretical CVSS severity.',
      'Inspect dataset and model licence tags (Apache-2.0, MIT, gated) before commercial deployment.',
      'Verify prerelease vs stable tags and SHA/checksum integrity before upgrading production runtimes.',
    ],
  },

  science: {
    tagline:
      'Direct access to raw physical telemetry, orbital encounters, seismic events and open scientific preprints without paywall friction.',
    painSolutions: [
      {
        pain: 'Scientific headlines sensationalize asteroid flybys and earthquakes without uncertainty bounds or depth context.',
        solution:
          'Inspect raw NASA/JPL CNEOS orbit uncertainty bounds and USGS magnitude/depth telemetry directly.',
        tool: 'approaches',
        actionLabel: 'Inspect NASA close approaches',
        values: { days: '60', distance: '0.05' },
      },
      {
        pain: 'Months-long journal review delays hide fast-moving breakthroughs in physics, astronomy and biology.',
        solution:
          'Track newly submitted arXiv preprints with direct PDF links and BibTeX/RIS citation exports.',
        tool: 'preprints',
        actionLabel: 'Browse arXiv preprints',
        values: { q: 'quantum', category: 'quant-ph', sort: 'recent' },
      },
      {
        pain: 'Seismic events are frequently revised after initial automated detection.',
        solution:
          'Follow live USGS earthquake feeds that preserve exact observation windows, depths and event URLs.',
        tool: 'quakes',
        actionLabel: 'Monitor USGS earthquakes',
        values: { period: 'week', mag: '4.5' },
      },
    ],
    benchmarks: [
      {
        name: 'NASA / JPL CNEOS',
        url: 'https://cneos.jpl.nasa.gov/',
        role: 'Orbital mechanics',
        highlight: 'Authoritative near-Earth object close-approach & orbit solutions.',
      },
      {
        name: 'US Geological Survey',
        url: 'https://earthquake.usgs.gov/',
        role: 'Seismic monitoring',
        highlight: 'Real-time global earthquake catalog & fault telemetry.',
      },
      {
        name: 'arXiv (Cornell)',
        url: 'https://arxiv.org/',
        role: 'Preprint archive',
        highlight: 'Open-access scientific preprints across physics, CS, math & astro.',
      },
      {
        name: 'Crossref',
        url: 'https://www.crossref.org/',
        role: 'DOI registry',
        highlight: 'Official scholarly DOI metadata & citation index.',
      },
    ],
    verifyChecklist: [
      'Distinguish peer-reviewed DOI publications (Crossref) from newly posted preprints (arXiv).',
      'Read nominal miss distance alongside lower/upper uncertainty bounds in NASA CNEOS tables.',
      'Check whether early USGS seismic readings are preliminary or seismologist-reviewed.',
    ],
  },

  education: {
    tagline:
      'Evaluating institutions, open coursework and national education investments with verified international registries.',
    painSolutions: [
      {
        pain: 'Students struggle to verify real university accreditation, official URLs and degree ROI amid opaque rankings.',
        solution:
          'Verify institutions via the Research Organization Registry (ROR) and model degree payback with our ROI lab.',
        tool: 'universities',
        actionLabel: 'Verify universities (ROR)',
        values: { q: 'Delhi' },
      },
      {
        pain: 'High tuition costs push learners to search for rigorous, zero-cost university-grade coursework.',
        solution:
          'Search MIT Learn courses directly with delivery format and free/paid cost classification.',
        tool: 'courses',
        actionLabel: 'Search MIT Learn courses',
        values: { q: 'engineering' },
      },
      {
        pain: 'Policy analysts lack clean cross-country comparisons of public education and R&D spending.',
        solution:
          'Chart World Bank annual series for education % of GDP, R&D expenditure and pupil–teacher ratios.',
        tool: 'edu-spending',
        actionLabel: 'Compare education spending',
        values: { country: 'IN', indicator: 'SE.XPD.TOTL.GD.ZS' },
      },
    ],
    benchmarks: [
      {
        name: 'World Bank / UNESCO UIS',
        url: 'https://data.worldbank.org/topic/education',
        role: 'Global statistics',
        highlight: 'Comparable literacy, completion, enrolment & R&D spending series.',
      },
      {
        name: 'MIT Open Learning',
        url: 'https://learn.mit.edu/',
        role: 'Open courseware',
        highlight: 'University-grade engineering, CS & science courses.',
      },
      {
        name: 'ROR Registry',
        url: 'https://ror.org/',
        role: 'Institution registry',
        highlight: 'Persistent global identifiers for verified research universities.',
      },
      {
        name: 'GOV.UK Scholarships',
        url: 'https://www.gov.uk/',
        role: 'Public funding',
        highlight: 'Official UK student finance & scholarship guidance.',
      },
    ],
    verifyChecklist: [
      'Gross tertiary enrolment can exceed 100% because it includes mature and returning learners.',
      'Compare identical reporting years across countries since UNESCO UIS lags differ by nation.',
      'Always verify scholarship eligibility and deadlines on the issuing government or university domain.',
    ],
  },

  legal: {
    tagline:
      'Primary statutory texts, executive orders, regulatory notices and court judgments with exact citations and commencement dates.',
    painSolutions: [
      {
        pain: 'Fast-moving executive orders and agency rulemaking overwhelm compliance teams relying on secondary blogs.',
        solution:
          'Inspect US Federal Register executive orders, proposed rules and eCFR sections directly with official PDFs.',
        tool: 'executive-orders',
        actionLabel: 'Track US Executive Orders',
        values: { kind: 'executive_order' },
      },
      {
        pain: 'Cross-border legal researchers waste hours switching between incompatible court and parliament portals.',
        solution:
          'Search UK, US and Indian court archives plus UK Parliament bills and legislation.gov.uk Acts in one desk.',
        tool: 'judgments',
        actionLabel: 'Search court judgments',
        values: { jurisdiction: 'uk', q: '' },
      },
      {
        pain: 'Confusing bill proposals with enacted statutes leads to costly compliance errors.',
        solution:
          'Verify parliamentary stage, royal assent and enacted Statutory Instruments directly against primary texts.',
        tool: 'uk-legislation',
        actionLabel: 'Inspect UK Acts & SIs',
        values: { type: 'ukpga' },
      },
    ],
    benchmarks: [
      {
        name: 'US Federal Register & eCFR',
        url: 'https://www.federalregister.gov/',
        role: 'US federal law',
        highlight: 'Daily official journal of executive orders, rules & notices.',
      },
      {
        name: 'legislation.gov.uk',
        url: 'https://www.legislation.gov.uk/',
        role: 'UK statute book',
        highlight: 'Official UK Public General Acts & Statutory Instruments.',
      },
      {
        name: 'CourtListener (Free Law)',
        url: 'https://www.courtlistener.com/',
        role: 'US case law',
        highlight: 'Open archive of millions of federal and state judicial opinions.',
      },
      {
        name: 'UK Parliament Bills',
        url: 'https://bills.parliament.uk/',
        role: 'Legislative tracker',
        highlight: 'Stage-by-stage status of UK Parliamentary legislation.',
      },
    ],
    verifyChecklist: [
      'Confirm commencement dates and later amendments before citing any statute or regulation as active law.',
      'Verify whether a court decision has been appealed, distinguished or overruled.',
      'Use official PDF / citation numbers for formal legal filings; workspace tools do not substitute for counsel.',
    ],
  },

  business: {
    tagline:
      'Audited SEC XBRL fundamentals, verified Legal Entity Identifiers, startup cohorts and federal grant opportunities.',
    painSolutions: [
      {
        pain: 'Financial portals hide or alter adjusted metrics behind paywalls instead of showing audited GAAP filings.',
        solution:
          'Pull multi-year audited Revenue, Net Income, Assets, Cash and Diluted EPS straight from SEC EDGAR XBRL for any US ticker.',
        tool: 'company-financials',
        actionLabel: 'Chart SEC XBRL financials',
        values: { ticker: 'NVDA', metric: 'revenue' },
      },
      {
        pain: 'B2B due diligence and KYB checks struggle to confirm legal registration and parent entities across borders.',
        solution:
          'Verify global Legal Entity Identifiers (LEI), legal addresses and active registration status via GLEIF.',
        tool: 'entities',
        actionLabel: 'Verify company LEI (GLEIF)',
        values: { q: 'Infosys' },
      },
      {
        pain: 'Founders miss non-dilutive R&D and innovation funding hidden inside dense federal portals.',
        solution:
          'Search open Grants.gov opportunities alongside Y Combinator startup cohort benchmarks.',
        tool: 'funding',
        actionLabel: 'Find Grants.gov funding',
        values: { q: 'energy' },
      },
    ],
    benchmarks: [
      {
        name: 'US SEC EDGAR',
        url: 'https://www.sec.gov/edgar/searchedgar/companysearch',
        role: 'Securities regulator',
        highlight: 'Primary 10-K, 10-Q, 8-K filings & structured XBRL financial facts.',
      },
      {
        name: 'GLEIF Global LEI',
        url: 'https://www.gleif.org/',
        role: 'Entity registry',
        highlight: 'ISO 17442 Legal Entity Identifier verification worldwide.',
      },
      {
        name: 'Grants.gov',
        url: 'https://www.grants.gov/',
        role: 'Federal funding',
        highlight: 'Official US federal grant & cooperative agreement postings.',
      },
      {
        name: 'Y Combinator Directory',
        url: 'https://www.ycombinator.com/companies',
        role: 'Startup benchmark',
        highlight: 'Cohort tracking for venture-backed startups.',
      },
    ],
    verifyChecklist: [
      'Check fiscal year-end dates and restatements (10-K/A) when comparing SEC XBRL figures across peers.',
      'Verify LEI registration status (ISSUED vs LAPSED) in GLEIF before onboarding counterparties.',
      'Pair headline revenue growth with cash runway and LTV:CAC unit economics.',
    ],
  },

  economics: {
    tagline:
      'Central-bank policy rates, Treasury yield spreads, sovereign debt, ECB currency trends and global macro accounts.',
    painSolutions: [
      {
        pain: 'Investors and businesses struggle to track recession signals like yield-curve inversions and real inflation in one view.',
        solution:
          'Chart FRED Fed Funds, 10Y Treasury yields, 10Y–2Y spreads, CPI and PCE directly alongside Fisher real-return math.',
        tool: 'macro-benchmarks',
        actionLabel: 'Inspect 10Y–2Y yield spread',
        values: { series: 'T10Y2Y', period: '5' },
      },
      {
        pain: 'Cross-border importers and travellers face opaque FX markups without seeing central-bank reference trends.',
        solution:
          'Inspect historical daily ECB reference currency charts via Frankfurter before converting funds.',
        tool: 'fx-history',
        actionLabel: 'Chart USD/INR FX history',
        values: { base: 'USD', target: 'INR', days: '90' },
      },
      {
        pain: 'Viral claims conflate sovereign debt stock with annual deficits and ignore borrowing-cost shifts.',
        solution:
          'Inspect daily US Treasury Debt to the Penny alongside monthly average interest rates on Bills, Notes and TIPS.',
        tool: 'treasury-rates',
        actionLabel: 'Check US Treasury rates',
        values: { security: 'Treasury Bills' },
      },
    ],
    benchmarks: [
      {
        name: 'FRED (St. Louis Fed)',
        url: 'https://fred.stlouisfed.org/',
        role: 'Macro database',
        highlight: '800,000+ US & international central-bank and BLS economic series.',
      },
      {
        name: 'US Treasury Fiscal Data',
        url: 'https://fiscaldata.treasury.gov/',
        role: 'Sovereign treasury',
        highlight: 'Daily federal debt, interest rates & Monthly Treasury Statements.',
      },
      {
        name: 'World Bank Open Data',
        url: 'https://data.worldbank.org/',
        role: 'Global accounts',
        highlight: 'Cross-country GDP, inflation, employment & development indicators.',
      },
      {
        name: 'Frankfurter (ECB)',
        url: 'https://frankfurter.dev/',
        role: 'FX reference',
        highlight: 'Official European Central Bank daily reference exchange rates.',
      },
    ],
    verifyChecklist: [
      'Always distinguish nominal vs real (inflation-adjusted) rates and index base years (e.g. CPI 1982-84=100).',
      'Sovereign debt is a point-in-time stock; budget deficits are period flows.',
      'Check whether series are seasonally adjusted (SA) or not seasonally adjusted (NSA) before comparing months.',
    ],
  },

  news: {
    tagline:
      'Lateral reading across international public broadcasters, live UN/EC disaster alerts and independent fact-checkers.',
    painSolutions: [
      {
        pain: 'Algorithmic feeds trap readers in single-source bubbles and amplify unverified viral claims.',
        solution:
          'Compare BBC, UN News, NPR, Al Jazeera and Deutsche Welle dispatches side-by-side with independent fact checks.',
        tool: 'global-wires',
        actionLabel: 'Compare international wires',
        values: { publisher: 'npr' },
      },
      {
        pain: 'Breaking humanitarian and natural disasters suffer from rumor cascades on social media.',
        solution:
          'Verify live disaster severity levels and coordinates directly from the UN/EC GDACS alert system.',
        tool: 'disaster-alerts',
        actionLabel: 'Check GDACS disaster alerts',
        values: { level: 'all' },
      },
      {
        pain: 'Readers lack a structured way to audit suspicious articles before sharing them.',
        solution:
          'Use the Fact Checks desk together with the interactive 6-point Lateral Reading Scorecard below.',
        tool: 'checks',
        actionLabel: 'Open fact checks',
      },
    ],
    benchmarks: [
      {
        name: 'BBC News',
        url: 'https://www.bbc.co.uk/news',
        role: 'Public broadcaster',
        highlight: 'Editorial accuracy standards & global bureau dispatches.',
      },
      {
        name: 'UN News & GDACS',
        url: 'https://news.un.org/',
        role: 'Intergovernmental wire',
        highlight: 'Official United Nations reporting & global disaster alerts.',
      },
      {
        name: 'NPR / Al Jazeera / DW',
        url: 'https://www.npr.org/',
        role: 'Global wires',
        highlight: 'Multi-region perspectives across North America, MENA & Europe.',
      },
      {
        name: 'Full Fact & FactCheck.org',
        url: 'https://fullfact.org/',
        role: 'Fact-checking',
        highlight: 'Independent evidence-backed claim verification.',
      },
    ],
    verifyChecklist: [
      'Check the dateline and original publication timestamp — old footage frequently resurfaces during breaking events.',
      'Corroborate major claims across at least two independent newsrooms or primary agency bulletins.',
      'Trace quotes and charts back to the primary report rather than social-media screenshots.',
    ],
  },

  travel: {
    tagline:
      'Transparent fare comparison, live airport & rail boards, destination advisories and national holiday planning.',
    painSolutions: [
      {
        pain: 'Travellers get hit by hidden fare shifts, unexpected local public holidays and closed banks/transit on arrival.',
        solution:
          'Pair exact-date flight comparison with Nager.Date public holidays and Trip Essentials (weather, FX & airports).',
        tool: 'public-holidays',
        actionLabel: 'Check destination holidays',
        values: { country: 'JP', year: '2026' },
      },
      {
        pain: 'Day-of-travel disruptions require jumping across airline apps, rail boards and traffic websites.',
        solution:
          'Track live flights, airport boards, Amtrak/Indian/European rail and road incidents in one workspace.',
        tool: 'flight-status',
        actionLabel: 'Track a flight live',
      },
      {
        pain: 'Entry visa rules and regional safety advisories change rapidly.',
        solution:
          'Read dated UK FCDO destination advisory sections directly with full change descriptions.',
        tool: 'travel-advice',
        actionLabel: 'Read travel advisories',
        values: { destination: 'japan' },
      },
    ],
    benchmarks: [
      {
        name: 'UK FCDO Travel Advice',
        url: 'https://www.gov.uk/foreign-travel-advice',
        role: 'Official advisory',
        highlight: 'Entry requirements, local laws & regional safety updates.',
      },
      {
        name: 'Cirium / FlightStats',
        url: 'https://www.flightstats.com/',
        role: 'Aviation telemetry',
        highlight: 'Live flight status, terminals, gates & airport boards.',
      },
      {
        name: 'OpenSky Network',
        url: 'https://opensky-network.org/',
        role: 'ADS-B tracking',
        highlight: 'Open air-traffic receiver observations worldwide.',
      },
      {
        name: 'Wikivoyage',
        url: 'https://en.wikivoyage.org/',
        role: 'Open travel guide',
        highlight: 'Community-edited destination logistics & neighbourhood guides.',
      },
    ],
    verifyChecklist: [
      'Confirm baggage allowances and fare conditions on the final booking seller before payment.',
      'Cross-check local public holidays and passport validity rules (many countries require 6 months remaining).',
      'Flight and rail schedules use local station/airport timezones; confirm live gate changes on departure day.',
    ],
  },

  shopping: {
    tagline:
      'Beat shrinkflation and unsafe products with BLS category inflation trends, CPSC/FDA recalls and transparent variant comparisons.',
    painSolutions: [
      {
        pain: 'Shrinkflation and confusing discount tiers make it hard to tell which pack size or offer is actually cheaper.',
        solution:
          'Use the interactive Shrinkflation & Unit Price Comparator below alongside live retailer variant offers.',
        tool: 'offers',
        actionLabel: 'Compare product offers',
      },
      {
        pain: 'Consumers rarely hear about dangerous lithium-battery, appliance or personal-care recalls after buying.',
        solution:
          'Search US CPSC consumer product recalls and US FDA health device recalls by brand or model.',
        tool: 'product-recalls',
        actionLabel: 'Search CPSC safety recalls',
        values: { window: '90' },
      },
      {
        pain: 'Shoppers cannot tell whether a price hike is store-specific or broad category inflation.',
        solution:
          'Inspect official US BLS CPI trends for groceries, electronics, apparel, used cars and fuel.',
        tool: 'consumer-prices',
        actionLabel: 'Check category CPI trends',
        values: { series: 'CUSR0000SEEE01', period: '5' },
      },
    ],
    benchmarks: [
      {
        name: 'US CPSC SaferProducts',
        url: 'https://www.cpsc.gov/Recalls',
        role: 'Safety regulator',
        highlight: 'Official hazard notices, affected units & manufacturer remedies.',
      },
      {
        name: 'US Bureau of Labor Statistics',
        url: 'https://www.bls.gov/cpi/',
        role: 'Price statistics',
        highlight: 'Official Consumer Price Index across household categories.',
      },
      {
        name: 'Open Library',
        url: 'https://openlibrary.org/',
        role: 'Book registry',
        highlight: 'ISBN & edition verification for comparing books.',
      },
      {
        name: 'US FDA Device Recalls',
        url: 'https://open.fda.gov/',
        role: 'Health safety',
        highlight: 'Personal health & medical consumer device recalls.',
      },
    ],
    verifyChecklist: [
      'Compare normalized unit price (per kg, per 100g, per count) rather than sticker price.',
      'Check exact model and serial/lot numbers against CPSC and FDA recall notices.',
      'Verify shipping fees, currency conversion and return policies on the retailer’s checkout page.',
    ],
  },

  sports: {
    tagline:
      'Live multi-league scoreboards, Formula 1 championship tables, cricket fixtures and statistical projection tools.',
    painSolutions: [
      {
        pain: 'Fans following global football, US leagues, cricket and F1 have to juggle five separate ad-heavy apps.',
        solution:
          'Follow live ESPN scoreboards, ESPNcricinfo cricket fixtures, team calendars and Jolpica F1 standings in one desk.',
        tool: 'formula1',
        actionLabel: 'View F1 Championship',
        values: { board: 'drivers' },
      },
      {
        pain: 'Mid-season standings alone hide whether a team is on pace for playoffs, title contention or relegation.',
        solution:
          'Combine live standings with the Season Pace & Elo Rating Delta calculator below.',
        tool: 'standings',
        actionLabel: 'Check league standings',
      },
      {
        pain: 'Delayed or stale score widgets mislead viewers during live play.',
        solution:
          'Use auto-refreshing 30-second scoreboards that display exact in-play/final match states and provider links.',
        tool: 'scores',
        actionLabel: 'Open live scoreboard',
      },
    ],
    benchmarks: [
      {
        name: 'ESPN',
        url: 'https://www.espn.com/',
        role: 'Global sports data',
        highlight: 'Live football, NBA, NFL, NHL, MLB scoreboards & standings.',
      },
      {
        name: 'ESPNcricinfo',
        url: 'https://www.espncricinfo.com/',
        role: 'Cricket authority',
        highlight: 'International & domestic cricket scorecards and innings detail.',
      },
      {
        name: 'Jolpica / Formula 1',
        url: 'https://www.formula1.com/',
        role: 'Motorsport data',
        highlight: 'Driver standings, constructor tables & Grand Prix schedules.',
      },
    ],
    verifyChecklist: [
      'Confirm whether a score is live in-play or officially final before logging statistics.',
      'Fixture kickoff times are reported in UTC/provider timezones and can shift for broadcast windows.',
      'Compare points-per-game rather than raw points when teams have played unequal matches.',
    ],
  },

  'real-estate': {
    tagline:
      'Verify recorded sales, track home price indices, housing supply, rent inflation and true mortgage/rent-vs-buy economics.',
    painSolutions: [
      {
        pain: 'Listing portals show asking prices and opaque estimates rather than verified sale transfers and macro supply.',
        solution:
          'Inspect recorded NYC Dept of Finance sales, Case-Shiller/BIS price indices and Census housing supply & starts.',
        tool: 'housing-supply',
        actionLabel: 'Inspect housing supply & rent',
        values: { series: 'MSPUS', period: '10' },
      },
      {
        pain: 'Buyers underestimate total 30-year interest cost and forget to compare 15-year vs 30-year amortization.',
        solution:
          'Pair live Freddie Mac PMMS weekly benchmarks with the amortization and Rent-vs-Buy analyzer.',
        tool: 'mortgages',
        actionLabel: 'Open mortgage benchmarks',
        values: { series: 'MORTGAGE30US', period: '5' },
      },
      {
        pain: 'Renters and investors lack objective rent-inflation benchmarks.',
        solution:
          'Track official US BLS Rent of Primary Residence CPI alongside local urban housing indicators.',
        tool: 'houseprices',
        actionLabel: 'Compare house price indices',
      },
    ],
    benchmarks: [
      {
        name: 'Freddie Mac PMMS',
        url: 'https://www.freddiemac.com/pmms',
        role: 'Mortgage benchmark',
        highlight: 'Weekly national 30-year and 15-year fixed mortgage survey.',
      },
      {
        name: 'US Census & HUD (FRED)',
        url: 'https://fred.stlouisfed.org/',
        role: 'Housing supply',
        highlight: 'Median sales prices, housing starts & monthly supply of new homes.',
      },
      {
        name: 'NYC Dept of Finance',
        url: 'https://www.nyc.gov/site/finance/property/property-rolling-sales-data.page',
        role: 'Public deeds',
        highlight: 'Recorded borough-level property transfers and consideration.',
      },
      {
        name: 'Bank for International Settlements',
        url: 'https://www.bis.org/',
        role: 'Global house prices',
        highlight: 'International residential property indices (India, UK, Canada, France).',
      },
    ],
    verifyChecklist: [
      'Property transfers with nominal $0–$10 consideration are typically family/entity transfers, not market sales.',
      'Monthly mortgage estimates exclude property tax, insurance, HOA dues and maintenance (typically 1–2%/yr).',
      'Compare local active inventory and months of supply alongside national price indices.',
    ],
  },

  weather: {
    tagline:
      'Official severe weather warnings, hyper-local forecasts, air quality, 7-day UV/wind extremes, marine waves and NASA satellite imagery.',
    painSolutions: [
      {
        pain: 'Consumer weather apps oversimplify dangerous heat, UV exposure, air pollution and severe storm warnings into single icons.',
        solution:
          'Combine live US NWS severe alerts, CAMS hourly PM2.5/AQI, 7-day UV extremes and NOAA Heat Index/Wind Chill math.',
        tool: 'weather-alerts',
        actionLabel: 'Check active severe alerts',
        values: { severity: 'Extreme,Severe' },
      },
      {
        pain: 'Coastal communities, sailors and port operations need wave height and swell period, not just land wind speed.',
        solution:
          'Inspect hourly significant wave height, swell height and wave period via Open-Meteo Marine.',
        tool: 'marine-forecast',
        actionLabel: 'Open marine wave forecast',
        values: { place: 'Mumbai', region: 'IN' },
      },
      {
        pain: 'Weather models miss localized cloud cover and smoke plumes visible from orbit.',
        solution:
          'Verify cloud and smoke patterns directly with NASA Worldview Terra MODIS satellite reflectance.',
        tool: 'satellite',
        actionLabel: 'View NASA satellite imagery',
      },
    ],
    benchmarks: [
      {
        name: 'US National Weather Service',
        url: 'https://www.weather.gov/',
        role: 'Official warnings',
        highlight: 'Authoritative active watches, warnings & emergency instructions.',
      },
      {
        name: 'MET Norway',
        url: 'https://www.met.no/',
        role: 'Meteorological institute',
        highlight: 'High-precision global Locationforecast numerical weather model.',
      },
      {
        name: 'Copernicus CAMS / Open-Meteo',
        url: 'https://open-meteo.com/',
        role: 'Atmospheric & marine',
        highlight: 'Hourly air quality (PM2.5/PM10/O₃), UV extremes & wave models.',
      },
      {
        name: 'NASA Worldview / NOAA',
        url: 'https://worldview.earthdata.nasa.gov/',
        role: 'Earth observation',
        highlight: 'Daily satellite reflectance & Mauna Loa atmospheric CO₂.',
      },
    ],
    verifyChecklist: [
      'Check the model issue time (UTC) and local station readings when severe storms approach.',
      'Distinguish Watch (conditions favorable) from Warning (imminent or occurring hazard) in NWS bulletins.',
      'Air quality indices differ by region (European AQI vs US EPA AQI); compare raw µg/m³ PM2.5 directly.',
    ],
  },

  environment: {
    tagline:
      'Live hazard tracking, flood warnings, biodiversity taxonomy, protected land metrics and atmospheric CO₂ records.',
    painSolutions: [
      {
        pain: 'Communities and insurers lack unified real-time visibility into active wildfires, floods, cyclones and volcanic plumes.',
        solution:
          'Track NASA EONET natural events, UK Environment Agency flood warnings and UN/EC GDACS hazard bulletins.',
        tool: 'flood-warnings',
        actionLabel: 'Check live flood warnings',
        values: { severity: '2' },
      },
      {
        pain: 'Sustainability claims rarely tie everyday electricity and travel choices to verified emission factors.',
        solution:
          'Quantify annual kgCO₂e footprints with the EPA/DEFRA Carbon Estimator alongside Mauna Loa CO₂ observations.',
        tool: 'climate',
        actionLabel: 'Inspect Mauna Loa CO₂',
      },
      {
        pain: 'Conservation and ecological assessments require standardized species taxonomy rather than common names.',
        solution:
          'Verify accepted scientific names, ranks and classifications directly from GBIF.',
        tool: 'species',
        actionLabel: 'Search GBIF biodiversity',
        values: { q: 'orchid' },
      },
    ],
    benchmarks: [
      {
        name: 'NASA EONET',
        url: 'https://eonet.gsfc.nasa.gov/',
        role: 'Earth observatory',
        highlight: 'Curated global wildfire, volcano & severe-storm geometry.',
      },
      {
        name: 'UK Environment Agency',
        url: 'https://check-for-flooding.service.gov.uk/',
        role: 'Flood monitoring',
        highlight: 'Real-time river & coastal flood warnings and severity levels.',
      },
      {
        name: 'GBIF',
        url: 'https://www.gbif.org/',
        role: 'Biodiversity network',
        highlight: 'Global taxonomic backbone and open species records.',
      },
      {
        name: 'NOAA Global Monitoring Lab',
        url: 'https://gml.noaa.gov/',
        role: 'Climate baseline',
        highlight: 'Primary Mauna Loa atmospheric greenhouse gas observations.',
      },
    ],
    verifyChecklist: [
      'Always check the latest geometry observation timestamp on open NASA EONET natural events.',
      'Follow local civil-defense and hydro-meteorological warnings for evacuation decisions.',
      'Distinguish regional forest cover (% land) from intact primary ecosystem area.',
    ],
  },

  agriculture: {
    tagline:
      'Agronomy-grade evapotranspiration & soil moisture forecasts, global IMF staple benchmarks and FAO crop standards.',
    painSolutions: [
      {
        pain: 'Over- or under-irrigating fields wastes water and stresses crops when growers rely only on generic rain forecasts.',
        solution:
          'Track local FAO reference evapotranspiration (ET₀), surface soil moisture and solar radiation via Open-Meteo Agro + the Irrigation Calculator.',
        tool: 'agro-weather',
        actionLabel: 'Check soil & ET₀ forecast',
        values: { place: 'Ludhiana', region: 'IN', measure: 'et0_fao_evapotranspiration' },
      },
      {
        pain: 'Growers and food buyers face volatile input/output swings across wheat, maize, rice, soybeans, coffee, sugar and cocoa.',
        solution:
          'Compare IMF monthly global benchmarks with CBOT/ICE exchange futures and World Bank national yield trends.',
        tool: 'staple-prices',
        actionLabel: 'Inspect IMF staple prices',
        values: { series: 'PWHEAMTUSDM', period: '5' },
      },
      {
        pain: 'Agronomy research and extension terms vary across languages and regional standards.',
        solution:
          'Standardize crop and farming terminology through FAO AGROVOC alongside peer-reviewed cultivation papers.',
        tool: 'crops',
        actionLabel: 'Search FAO AGROVOC',
        values: { q: 'wheat' },
      },
    ],
    benchmarks: [
      {
        name: 'FAO (UN Agriculture)',
        url: 'https://www.fao.org/',
        role: 'Global agronomy',
        highlight: 'AGROVOC taxonomy, crop water standards & food security data.',
      },
      {
        name: 'IMF Commodity Prices',
        url: 'https://www.imf.org/en/research/commodity-prices',
        role: 'Global benchmarks',
        highlight: 'Monthly international prices for wheat, maize, rice, soy, coffee & cocoa.',
      },
      {
        name: 'Open-Meteo Agro',
        url: 'https://open-meteo.com/',
        role: 'Agro-meteorology',
        highlight: 'Soil moisture, soil temperature & FAO ET₀ forecasts.',
      },
      {
        name: 'World Bank Ag Indicators',
        url: 'https://data.worldbank.org/topic/agriculture-and-rural-development',
        role: 'Yield statistics',
        highlight: 'Country-level cereal yields (kg/ha) and arable land share.',
      },
    ],
    verifyChecklist: [
      'Adjust international benchmark prices (USD/tonne) for local basis, freight, moisture grade and FX.',
      'Pair modelled ET₀ with crop-stage coefficient (Kc) and recent effective rainfall before scheduling irrigation.',
      'Check whether yield series are reported per harvested hectare versus planted area.',
    ],
  },

  energy: {
    tagline:
      'Real-time grid carbon intensity, European renewable generation mix, day-ahead power prices and EIA fuel benchmarks.',
    painSolutions: [
      {
        pain: 'EV owners, data centers and factories rarely know when grid electricity is cleanest or cheapest to draw.',
        solution:
          'Monitor live GB half-hourly carbon intensity (gCO₂/kWh), European renewable load share and day-ahead bidding-zone prices.',
        tool: 'carbon-intensity',
        actionLabel: 'Check live carbon intensity',
      },
      {
        pain: 'Energy transition debates rely on outdated annual snapshots instead of real-time generation telemetry.',
        solution:
          'Inspect live Fraunhofer ISE Energy-Charts generation mixes across Germany, France, Switzerland, Netherlands, Austria and Belgium.',
        tool: 'eu-power-mix',
        actionLabel: 'Inspect EU live power mix',
        values: { country: 'de' },
      },
      {
        pain: 'Comparing oil, natural gas and retail fuel markets is confusing because every market quotes different units.',
        solution:
          'Track EIA/FRED fuel benchmarks with explicit units ($/gallon, $/barrel, $/MMBtu) alongside our Solar & Carbon Lab.',
        tool: 'fuel-prices',
        actionLabel: 'Compare EIA fuel benchmarks',
        values: { series: 'DCOILBRENTEU', period: '5' },
      },
    ],
    benchmarks: [
      {
        name: 'Fraunhofer ISE Energy-Charts',
        url: 'https://www.energy-charts.info/',
        role: 'European grid data',
        highlight: 'Live power generation mix, renewable share & day-ahead prices.',
      },
      {
        name: 'NESO Carbon Intensity (GB)',
        url: 'https://carbonintensity.org.uk/',
        role: 'Grid operator',
        highlight: 'Half-hourly actual and forecast grid carbon intensity (gCO₂/kWh).',
      },
      {
        name: 'US Energy Information Admin',
        url: 'https://www.eia.gov/',
        role: 'Energy statistics',
        highlight: 'Brent/WTI crude, Henry Hub gas & US retail fuel benchmarks.',
      },
      {
        name: 'World Bank Renewables',
        url: 'https://data.worldbank.org/indicator/EG.ELC.RNEW.ZS',
        role: 'Global transition',
        highlight: 'Long-term renewable electricity output share by country.',
      },
    ],
    verifyChecklist: [
      'Always verify energy units: MWh vs kWh, $/bbl vs $/MMBtu, and gCO₂/kWh.',
      'Wholesale day-ahead electricity prices exclude grid tariffs, capacity levies and retail VAT.',
      'Check UTC vs local delivery intervals when scheduling flexible loads.',
    ],
  },

  automotive: {
    tagline:
      'Decode 17-character VINs, inspect NHTSA 5-star crash ratings, verify open recalls and compare EV vs petrol ownership economics.',
    painSolutions: [
      {
        pain: 'Used-car buyers face hidden recalls, misrepresented trims and unknown assembly/powertrain specs.',
        solution:
          'Decode any 17-character VIN via US NHTSA vPIC and cross-check official NHTSA recalls and owner complaints.',
        tool: 'vin-decoder',
        actionLabel: 'Decode a 17-char VIN',
        values: { vin: '5YJ3E1EA1PF000001' },
      },
      {
        pain: 'Marketing brochures cherry-pick safety awards instead of full frontal, side and rollover crash test data.',
        solution:
          'Inspect official US NHTSA NCAP 5-star crash ratings with rollover risk percentages and open investigation counts.',
        tool: 'safety-ratings',
        actionLabel: 'Check 5-star crash ratings',
        values: { year: '2024', make: 'Tesla', model: 'Model 3' },
      },
      {
        pain: 'Shoppers struggle to calculate whether an EV’s fuel savings actually outweigh charging costs.',
        solution:
          'Pair US DOE EPA efficiency specs with the interactive EV vs Petrol TCO & Charging Time calculator.',
        tool: 'efficiency',
        actionLabel: 'Compare EPA vehicle specs',
      },
    ],
    benchmarks: [
      {
        name: 'US NHTSA (NCAP & vPIC)',
        url: 'https://www.nhtsa.gov/',
        role: 'Safety regulator',
        highlight: '5-star crash ratings, VIN decoding, recalls & ODI owner complaints.',
      },
      {
        name: 'US Dept of Energy FuelEconomy',
        url: 'https://www.fueleconomy.gov/',
        role: 'Efficiency authority',
        highlight: 'Official EPA MPG, MPGe, range and powertrain ratings.',
      },
    ],
    verifyChecklist: [
      'Always verify recall completion using the vehicle’s exact 17-character VIN with the manufacturer.',
      'Owner complaints in NHTSA ODI are unverified consumer reports; check official recall campaigns for confirmed defects.',
      'Real-world EV range varies with highway speed, cold weather and tire choice relative to EPA ratings.',
    ],
  },

  space: {
    tagline:
      'Live NOAA solar storm & geomagnetic Kp tracking, launch calendars, spaceflight events, orbital TLEs and exoplanet archives.',
    painSolutions: [
      {
        pain: 'Satellite operators, aviation crews and aurora watchers need live geomagnetic storm alerts — not delayed news recaps.',
        solution:
          'Track live 3-hour NOAA SWPC Planetary Kp indices (G1–G5 storm scale) and active space-weather alerts.',
        tool: 'space-weather',
        actionLabel: 'Monitor live Kp & solar storms',
      },
      {
        pain: 'Launch scrubs, docking windows and EVA spacewalks shift continuously across agencies and private providers.',
        solution:
          'Follow live Launch Library upcoming launches and spaceflight event webcasts alongside CelesTrak orbital elements.',
        tool: 'space-events',
        actionLabel: 'Track upcoming space events',
      },
      {
        pain: 'Exploring confirmed exoplanets and NASA mission archives usually requires specialized astronomy query syntax.',
        solution:
          'Filter the NASA Exoplanet Archive by discovery method and browse NASA archival imagery with full mission credits.',
        tool: 'exoplanets',
        actionLabel: 'Explore NASA exoplanets',
        values: { method: 'Transit' },
      },
    ],
    benchmarks: [
      {
        name: 'NOAA Space Weather (SWPC)',
        url: 'https://www.swpc.noaa.gov/',
        role: 'Space weather',
        highlight: 'Planetary Kp geomagnetic index, solar flares & CME bulletins.',
      },
      {
        name: 'NASA Exoplanet & Media Archives',
        url: 'https://exoplanetarchive.ipac.caltech.edu/',
        role: 'Space agency',
        highlight: 'Confirmed exoplanets, orbital parameters & archival mission photos.',
      },
      {
        name: 'CelesTrak',
        url: 'https://celestrak.org/',
        role: 'Orbital tracking',
        highlight: 'Civilian satellite orbit elements (TLE/GP) with reference epochs.',
      },
      {
        name: 'The Space Devs (Launch Library)',
        url: 'https://thespacedevs.com/',
        role: 'Launch schedule',
        highlight: 'Global rocket launches, dockings, landings & webcast links.',
      },
    ],
    verifyChecklist: [
      'Kp ≥ 5 corresponds to a G1 geomagnetic storm; Kp ≥ 7 signals strong G3+ disruptions and mid-latitude aurora.',
      'Launch windows are reported in UTC and move frequently due to range weather and technical holds.',
      'Check CelesTrak element epoch timestamps — orbital elements degrade over days for low-Earth satellites.',
    ],
  },

  developer: {
    tagline:
      'Cross-ecosystem open-source vulnerability auditing, package registries (npm, PyPI, crates.io), GitHub repos and MDN docs.',
    painSolutions: [
      {
        pain: 'Transitive dependency vulnerabilities across npm, PyPI, Go and Rust silently expose apps to supply-chain attacks.',
        solution:
          'Run instant OpenSSF OSV.dev vulnerability audits across 8 ecosystems to see exact CVEs, GHSAs and patched versions.',
        tool: 'vuln-scanner',
        actionLabel: 'Audit package CVEs (OSV)',
        values: { ecosystem: 'npm', pkg: 'lodash' },
      },
      {
        pain: 'Developers waste time switching between PyPI, npm, crates.io and GitHub to check maintenance health and yanked builds.',
        solution:
          'Inspect PyPI yanked status & SHA-256 digests, Rust crates downloads, npm versions and GitHub repo activity in one place.',
        tool: 'rust-crates',
        actionLabel: 'Explore Rust crates',
        values: { q: 'tokio', sort: 'downloads' },
      },
      {
        pain: 'AI code snippets frequently hallucinate deprecated Web API signatures or subnet calculations.',
        solution:
          'Verify browser APIs directly against MDN Web Docs and compute exact CIDR ranges in the Developer Lab below.',
        tool: 'docs',
        actionLabel: 'Search MDN Web Docs',
        values: { q: 'fetch' },
      },
    ],
    benchmarks: [
      {
        name: 'OSV.dev (Google / OpenSSF)',
        url: 'https://osv.dev/',
        role: 'Vulnerability database',
        highlight: 'Open cross-ecosystem CVE/GHSA advisory database with fixed versions.',
      },
      {
        name: 'GitHub',
        url: 'https://github.com/',
        role: 'Code hosting',
        highlight: 'Source repositories, licences, commit activity & release tags.',
      },
      {
        name: 'MDN Web Docs',
        url: 'https://developer.mozilla.org/',
        role: 'Web standards',
        highlight: 'Canonical HTML, CSS, JavaScript & Web API specifications.',
      },
      {
        name: 'PyPI / npm / crates.io',
        url: 'https://pypi.org/',
        role: 'Package registries',
        highlight: 'Official distribution artifacts, checksums & yanked status.',
      },
    ],
    verifyChecklist: [
      'A clean OSV check confirms no currently disclosed advisories — it is not a substitute for auditing newly published code.',
      'Verify exact package spelling and maintainer ownership to avoid typosquatting.',
      'Pin lockfile hashes and check yanked release flags on PyPI/crates.io before deploying.',
    ],
  },

  academic: {
    tagline:
      'Peer-reviewed DOIs, arXiv preprints, retraction tracking, life-science literature and 1-click RIS/BibTeX citation export.',
    painSolutions: [
      {
        pain: 'Researchers unknowingly cite retracted or corrected papers when relying on static PDF downloads.',
        solution:
          'Audit Crossref/Retraction Watch notices linked directly to affected DOIs before finalizing manuscripts.',
        tool: 'publication-updates',
        actionLabel: 'Check retractions & corrections',
        values: { kind: 'retraction' },
      },
      {
        pain: 'Formatting clean references and estimating defensible study sample sizes slows down literature reviews.',
        solution:
          'Export BibTeX and RIS citations directly from any Crossref or arXiv record and compute sample size in the Research Lab.',
        tool: 'preprints',
        actionLabel: 'Search arXiv preprints',
        values: { q: 'large language model', category: 'cs.AI', sort: 'recent' },
      },
      {
        pain: 'Biomedical and interdisciplinary literature is split across PubMed, Crossref and preprint servers.',
        solution:
          'Search Crossref DOIs, PubMed/Europe PMC life-science abstracts and verified journal ISSNs in one workspace.',
        tool: 'biomed',
        actionLabel: 'Search PubMed & Europe PMC',
        values: { q: 'public health' },
      },
    ],
    benchmarks: [
      {
        name: 'Crossref & Retraction Watch',
        url: 'https://www.crossref.org/',
        role: 'DOI & integrity',
        highlight: 'Official scholarly metadata, citation counts & retraction links.',
      },
      {
        name: 'arXiv',
        url: 'https://arxiv.org/',
        role: 'Open preprints',
        highlight: 'Rapid open-access dissemination across STEM & quantitative fields.',
      },
      {
        name: 'PubMed / Europe PMC',
        url: 'https://pubmed.ncbi.nlm.nih.gov/',
        role: 'Biomedical index',
        highlight: 'Peer-reviewed life-science and clinical literature.',
      },
    ],
    verifyChecklist: [
      'Always resolve a paper’s DOI and check for post-publication corrections, expressions of concern or retractions.',
      'Verify author affiliations, funding disclosures and sample sizes before generalizing findings.',
      'Cross-check arXiv preprints against their final published journal version when available.',
    ],
  },

  entertainment: {
    tagline:
      'Open cultural catalogues across films, music recordings, podcasts, museum artworks and international broadcast schedules.',
    painSolutions: [
      {
        pain: 'Media discovery is fragmented across walled streaming apps that hide credits, air times and original RSS feeds.',
        solution:
          'Search TVmaze international schedules, Apple Podcasts with direct RSS links, Wikidata films and MusicBrainz credits.',
        tool: 'podcasts',
        actionLabel: 'Search podcasts & RSS feeds',
        values: { q: 'technology' },
      },
      {
        pain: 'High-resolution, legally open museum art with verified provenance is hard to locate for creators and students.',
        solution:
          'Browse 130,000+ Art Institute of Chicago catalogue records with IIIF imagery, medium and provenance metadata.',
        tool: 'artworks',
        actionLabel: 'Explore museum artworks',
        values: { q: 'monet' },
      },
      {
        pain: 'Subscription creep leaves households paying for services they barely watch per hour.',
        solution:
          'Evaluate true watch-time and cost-per-hour value with the Media & Subscription Analyzer below.',
        tool: 'tv-guide',
        actionLabel: 'Browse today’s TV guide',
      },
    ],
    benchmarks: [
      {
        name: 'Art Institute of Chicago',
        url: 'https://www.artic.edu/collection',
        role: 'Museum archive',
        highlight: 'Open-access artworks with IIIF images & curatorial provenance.',
      },
      {
        name: 'TVmaze',
        url: 'https://www.tvmaze.com/',
        role: 'Broadcast schedule',
        highlight: 'Multi-country TV schedules, series status & creator profiles.',
      },
      {
        name: 'MusicBrainz & Apple Podcasts',
        url: 'https://musicbrainz.org/',
        role: 'Audio catalogues',
        highlight: 'Open recording credits, releases & podcast RSS feeds.',
      },
      {
        name: 'Wikidata',
        url: 'https://www.wikidata.org/',
        role: 'Structured film graph',
        highlight: 'Open multilingual film and cultural metadata.',
      },
    ],
    verifyChecklist: [
      'Check broadcast country and channel timezone when tracking live TV airings.',
      'Verify public-domain / CC0 copyright status on museum artwork pages before commercial reuse.',
      'Streaming availability varies by licensing territory independently of broadcast schedules.',
    ],
  },

  food: {
    tagline:
      'Combat nutrition misinformation with barcode label facts, FDA recall notices, grocery CPI tracking and full world recipes.',
    painSolutions: [
      {
        pain: 'Surveys show 8 in 10 consumers struggle to separate nutrition fact from conflicting social-media advice.',
        solution:
          'Inspect per-100g Open Food Facts label data directly by barcode and evaluate macro ratios in the Nutrition Lab.',
        tool: 'nutrition',
        actionLabel: 'Inspect barcode nutrition',
        values: { barcode: '3017620422003' },
      },
      {
        pain: 'Grocery inflation hits households unevenly across meats, dairy, produce and bakery aisles.',
        solution:
          'Track official US BLS CPI food sub-indices over 1 to 10 years alongside full measured world dishes.',
        tool: 'food-prices',
        actionLabel: 'Track grocery price inflation',
        values: { series: 'CUSR0000SAF11', period: '5' },
      },
      {
        pain: 'Allergen and pathogen food recalls move fast and require checking exact lot codes.',
        solution:
          'Search weekly US FDA food enforcement notices filtered by Class I severity and brand.',
        tool: 'food-recalls',
        actionLabel: 'Check Class I food recalls',
        values: { risk: 'Class I' },
      },
    ],
    benchmarks: [
      {
        name: 'US FDA Food Enforcement',
        url: 'https://open.fda.gov/apis/food/enforcement/',
        role: 'Food safety',
        highlight: 'Official pathogen, allergen & contamination recall notices.',
      },
      {
        name: 'Open Food Facts',
        url: 'https://world.openfoodfacts.org/',
        role: 'Open label DB',
        highlight: 'Barcode-level ingredients, nutrition facts & Nutri-Score.',
      },
      {
        name: 'US BLS Food CPI',
        url: 'https://www.bls.gov/cpi/',
        role: 'Grocery prices',
        highlight: 'Monthly consumer price indices by grocery category.',
      },
      {
        name: 'TheMealDB & Wikibooks',
        url: 'https://www.themealdb.com/',
        role: 'Open recipes',
        highlight: 'Measured global dishes, instructions & culinary reference.',
      },
    ],
    verifyChecklist: [
      'Always verify allergens and lot/best-by codes on the physical package — formulations change by region.',
      'Open Food Facts is community-contributed; cross-check critical dietary or medical nutrition needs on the label.',
      'Compare nutrition values per 100g/100ml rather than inconsistent manufacturer serving sizes.',
    ],
  },

  careers: {
    tagline:
      'Live remote & employer job boards, official BLS wage and JOLTS hiring benchmarks, and transparent compensation modeling.',
    painSolutions: [
      {
        pain: 'Ghost jobs and missing salary bands waste months of applicant effort while AI reshapes hiring benchmarks.',
        solution:
          'Search live Remotive, Arbeitnow and direct employer ATS boards paired with BLS wage growth and JOLTS openings.',
        tool: 'remote-jobs',
        actionLabel: 'Search live remote jobs',
        values: { board: 'remotive', q: 'engineer' },
      },
      {
        pain: 'Candidates accept offers without comparing total compensation, taxes and effective hourly rate.',
        solution:
          'Model base + bonus + equity, effective tax rate and weekly hours in the Total Comp Calculator below.',
        tool: 'labor-market',
        actionLabel: 'Inspect BLS wage & JOLTS trends',
        values: { series: 'CES0500000003', period: '5' },
      },
      {
        pain: 'Career switchers lack clear skill maps and official entry routes across trades and professions.',
        solution:
          'Compare UK National Careers Service occupation skill profiles and starter-to-experienced pay bands.',
        tool: 'role-skills',
        actionLabel: 'Explore occupation skills',
        values: { profile: 'software-developer' },
      },
    ],
    benchmarks: [
      {
        name: 'US BLS (Wages & JOLTS)',
        url: 'https://www.bls.gov/ooh/',
        role: 'Labour authority',
        highlight: 'Official hourly earnings, job openings, unemployment & outlook.',
      },
      {
        name: 'UK National Careers Service',
        url: 'https://nationalcareers.service.gov.uk/explore-careers',
        role: 'Skills profiles',
        highlight: 'Structured occupational skills, hours & entry pathways.',
      },
      {
        name: 'Remotive & Arbeitnow',
        url: 'https://remotive.com/',
        role: 'Live job boards',
        highlight: 'Active remote and international engineering/product listings.',
      },
    ],
    verifyChecklist: [
      'Verify whether advertised remote roles have geographic, timezone or work-authorization restrictions.',
      'Evaluate total compensation net of taxes, benefits, equity vesting cliff and expected weekly hours.',
      'Pair anecdotal salary threads with official BLS/ONS wage benchmarks.',
    ],
  },

  government: {
    tagline:
      'Follow public money, agency budgets, downloadable open datasets, federal notices and parliamentary accountability.',
    painSolutions: [
      {
        pain: 'Citizens and journalists struggle to see how trillion-dollar budgets actually translate into agency outlays.',
        solution:
          'Inspect USAspending.gov top-tier agency budget authority, obligations and outlays + Per-Capita Budget Lab.',
        tool: 'federal-spending',
        actionLabel: 'Inspect US agency budgets',
      },
      {
        pain: 'Public-sector datasets are scattered across dozens of ministry portals with inconsistent licences.',
        solution:
          'Search official data.gov.uk CKAN datasets by topic with publisher, licence and direct download links.',
        tool: 'open-datasets',
        actionLabel: 'Search open gov datasets',
        values: { q: 'transport' },
      },
      {
        pain: 'Tracking official ministerial answers and agency policy changes takes hours of manual reading.',
        solution:
          'Search UK Parliament written answers, GOV.UK public services and US Federal Register notices in one desk.',
        tool: 'written-answers',
        actionLabel: 'Search parliamentary answers',
        values: { q: 'transport' },
      },
    ],
    benchmarks: [
      {
        name: 'USAspending.gov',
        url: 'https://www.usaspending.gov/',
        role: 'Public spending',
        highlight: 'Official US federal agency budget authority, obligations & outlays.',
      },
      {
        name: 'data.gov.uk',
        url: 'https://www.data.gov.uk/',
        role: 'Open data portal',
        highlight: 'Searchable public-sector datasets under Open Government Licence.',
      },
      {
        name: 'UK Parliament & GOV.UK',
        url: 'https://questions-statements.parliament.uk/',
        role: 'Accountability',
        highlight: 'Official ministerial written answers & citizen service guidance.',
      },
      {
        name: 'US Federal Register & Grants.gov',
        url: 'https://www.federalregister.gov/',
        role: 'Rulemaking & grants',
        highlight: 'Published agency policies, notices & federal grant postings.',
      },
    ],
    verifyChecklist: [
      'Distinguish Budget Authority (permission to commit funds), Obligations (signed contracts) and Outlays (cash paid).',
      'Check fiscal year calendars (US federal FY runs Oct 1 – Sep 30; UK FY runs Apr 6 – Apr 5).',
      'Confirm dataset licence terms (e.g., UK OGL v3.0 or US public domain) before republishing.',
    ],
  },
};
