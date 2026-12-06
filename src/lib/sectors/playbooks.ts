export type WorkflowStep = {
  title: string;
  detail: string;
  tool: string;
  values?: Record<string, string>;
};

export type ResearchWorkflow = {
  name: string;
  goal: string;
  steps: WorkflowStep[];
};

export type GlossaryEntry = {
  term: string;
  meaning: string;
};

export type AiPrompt = {
  label: string;
  prompt: string;
};

export type SectorPlaybookData = {
  workflows: ResearchWorkflow[];
  glossary: GlossaryEntry[];
  aiPrompts: AiPrompt[];
};

export const sectorPlaybooks: Record<string, SectorPlaybookData> = {
  health: {
    workflows: [
      {
        name: 'Medicine Safety & Shortage Audit',
        goal: 'Vet a prescription drug for recalls, shortage risk and reported adverse signals.',
        steps: [
          { title: 'Check official label', detail: 'Read boxed warnings, contraindications and dosing from FDA labels.', tool: 'medicines', values: { q: 'ibuprofen' } },
          { title: 'Inspect FAERS reaction counts', detail: 'Compare most frequently reported MedDRA adverse events.', tool: 'adverse-events', values: { q: 'ibuprofen' } },
          { title: 'Verify recalls & shortages', detail: 'Confirm no active Class I recall or ongoing FDA drug shortage.', tool: 'drug-shortages', values: { status: 'Current' } },
        ],
      },
      {
        name: 'Clinical Trial Evidence Check',
        goal: 'Evaluate active studies and global health context for a condition.',
        steps: [
          { title: 'Review MedlinePlus topic', detail: 'Establish baseline clinical definitions and standard care.', tool: 'conditions', values: { q: 'asthma' } },
          { title: 'Filter recruiting trials', detail: 'Check trial phase, sponsor, eligibility and last update date.', tool: 'trials', values: { q: 'asthma', status: 'RECRUITING' } },
          { title: 'Check WHO global indicators', detail: 'Locate international epidemiological indicators from WHO GHO.', tool: 'who-indicators', values: { q: 'asthma' } },
        ],
      },
    ],
    glossary: [
      { term: 'Class I Recall (FDA)', meaning: 'Highest urgency recall where reasonable probability exists that exposure causes serious adverse health consequences or death.' },
      { term: 'FAERS (MedDRA)', meaning: 'FDA Adverse Event Reporting System coded with standardized MedDRA terms; signals require clinical interpretation and do not prove causation.' },
      { term: 'Package NDC', meaning: 'National Drug Code uniquely identifying labeler, product formulation and commercial package size.' },
      { term: 'Phase III Trial', meaning: 'Large randomized controlled study comparing a new treatment against standard of care prior to regulatory approval.' },
      { term: 'Drug Shortage (Current)', meaning: 'Period when total US supply of all clinically interchangeable versions is inadequate to meet projected demand.' },
    ],
    aiPrompts: [
      { label: 'Summarize FDA Class I recall trends', prompt: 'Using official US FDA enforcement reports (open.fda.gov), summarize the main reasons behind recent Class I drug and medical device recalls and how patients verify lot codes.' },
      { label: 'Compare clinical trial phases', prompt: 'Explain the evidence difference between Phase I, II, III and IV studies on ClinicalTrials.gov and what recruitment status flags mean for patients.' },
      { label: 'Interpret FAERS safety signals', prompt: 'Explain how pharmacovigilance analysts interpret FDA FAERS adverse event counts without confusing reporting volume with true clinical incidence.' },
    ],
  },

  technology: {
    workflows: [
      {
        name: 'Zero-Day Threat Triage',
        goal: 'Prioritize vulnerabilities under active exploitation across your stack.',
        steps: [
          { title: 'Check CISA KEV catalog', detail: 'Identify CVEs actively exploited in the wild and federal due dates.', tool: 'known-exploits', values: { ransomware: 'known' } },
          { title: 'Inspect NIST NVD CVSS scores', detail: 'Verify attack vector, CVSS v3 severity and affected software versions.', tool: 'nvd-cves', values: { q: 'openssl', severity: 'HIGH' } },
          { title: 'Read maintainer release notes', detail: 'Confirm exact patched release tags and breaking changes on GitHub.', tool: 'release-notes', values: { project: 'denoland/deno', channel: 'stable' } },
        ],
      },
      {
        name: 'Open-Source AI Stack Selection',
        goal: 'Evaluate open models, datasets and community engineering momentum.',
        steps: [
          { title: 'Compare model cards', detail: 'Check downloads, organisation and tags on Hugging Face.', tool: 'models', values: { q: 'whisper' } },
          { title: 'Audit training datasets', detail: 'Verify dataset licences, languages and gating before fine-tuning.', tool: 'ai-datasets', values: { q: 'reasoning', sort: 'downloads' } },
          { title: 'Read engineering pulse', detail: 'Review live Hacker News discussions for real-world deployment benchmarks.', tool: 'tech-pulse' },
        ],
      },
    ],
    glossary: [
      { term: 'CISA KEV', meaning: 'US Cybersecurity & Infrastructure Security Agency catalog of vulnerabilities confirmed to be actively exploited in the wild.' },
      { term: 'CVSS v3 / v4', meaning: 'Common Vulnerability Scoring System (0.0–10.0) measuring theoretical severity across attack vector, complexity and impact.' },
      { term: 'Quantization (INT4 / FP8)', meaning: 'Reducing model weight precision from 16-bit to 8-bit or 4-bit to cut GPU VRAM requirements with minimal quality loss.' },
      { term: 'KV Cache', meaning: 'Runtime GPU memory holding attention keys/values across context length; scales linearly with sequence length and batch size.' },
      { term: 'Gated Dataset / Model', meaning: 'Hugging Face asset requiring explicit licence acceptance or maintainer approval before download.' },
    ],
    aiPrompts: [
      { label: 'Prioritize CISA KEV vs CVSS', prompt: 'Explain why security teams pair CISA KEV (cisa.gov) with NIST NVD CVSS scores to triage patch order, and cite official CISA remediation guidance.' },
      { label: 'Compare open-weight LLM licensing', prompt: 'Compare Apache-2.0, MIT and custom community licences commonly found on Hugging Face model cards for commercial deployment.' },
      { label: 'AI supply-chain security checklist', prompt: 'Using OWASP GenAI Security Project guidance (owasp.org), outline the top supply-chain risks in AI packages, MCP servers and model weights.' },
    ],
  },

  science: {
    workflows: [
      {
        name: 'Earth Hazard Telemetry Check',
        goal: 'Inspect live seismic and volcanic activity directly from USGS observatories.',
        steps: [
          { title: 'Scan USGS earthquakes', detail: 'Filter magnitude 4.5+ events over the past 7 days with depth & location.', tool: 'quakes', values: { period: 'week', mag: '4.5' } },
          { title: 'Check elevated volcanoes', detail: 'Inspect USGS Volcano Alert Levels and aviation color codes.', tool: 'volcano-alerts' },
          { title: 'Inspect near-Earth approaches', detail: 'Read NASA/JPL CNEOS nominal distance and uncertainty bounds.', tool: 'approaches', values: { days: '60', distance: '0.05' } },
        ],
      },
      {
        name: 'Rapid Literature Scan',
        goal: 'Pair bleeding-edge arXiv preprints with peer-reviewed Crossref DOIs.',
        steps: [
          { title: 'Scan newest arXiv preprints', detail: 'Read abstracts and download open PDFs by field.', tool: 'preprints', values: { q: 'quantum', category: 'quant-ph', sort: 'recent' } },
          { title: 'Cross-check Crossref DOIs', detail: 'Find cited peer-reviewed papers and export BibTeX/RIS.', tool: 'papers', values: { q: 'astronomy', sort: 'cited' } },
        ],
      },
    ],
    glossary: [
      { term: 'Astronomical Unit (AU)', meaning: 'Mean Earth–Sun distance (~149.6 million km). 0.01 AU equals ~3.89 lunar distances.' },
      { term: 'Aviation Color Code', meaning: 'USGS volcanic ash hazard scale: GREEN (normal), YELLOW (advisory), ORANGE (heightened unrest/minor eruption), RED (major eruption).' },
      { term: 'TDB Time Scale', meaning: 'Barycentric Dynamical Time used by NASA/JPL for solar-system ephemerides and close-approach calculations.' },
      { term: 'Moment Magnitude (Mw)', meaning: 'Logarithmic seismic scale where each +1.0 increase releases ~31.6× more energy.' },
      { term: 'Preprint (arXiv)', meaning: 'Open scientific manuscript posted prior to or alongside formal journal peer review.' },
    ],
    aiPrompts: [
      { label: 'Explain USGS volcano alert codes', prompt: 'Explain the USGS Volcano Alert Level and Aviation Color Code system (volcanoes.usgs.gov) with examples of what triggers ORANGE Watch vs RED Warning.' },
      { label: 'How NASA CNEOS predicts flybys', prompt: 'Explain how NASA/JPL CNEOS computes asteroid close-approach uncertainty bounds (dist_min / dist_max) and why orbits narrow over time.' },
      { label: 'Latest quantum error correction milestones', prompt: 'Search recent arXiv quant-ph preprints and Crossref papers to summarize key milestones in fault-tolerant quantum error correction.' },
    ],
  },

  education: {
    workflows: [
      {
        name: 'University & Program Due Diligence',
        goal: 'Verify an institution, check open coursework and assess national investment.',
        steps: [
          { title: 'Verify institution in ROR', detail: 'Confirm official website, persistent ROR ID and location.', tool: 'universities', values: { q: 'Delhi' } },
          { title: 'Benchmark open courses', detail: 'Explore MIT Learn syllabus depth and free delivery formats.', tool: 'courses', values: { q: 'engineering' } },
          { title: 'Inspect national R&D spend', detail: 'Compare country education and R&D investment (% GDP).', tool: 'edu-spending', values: { country: 'IN', indicator: 'GB.XPD.RSDV.GD.ZS' } },
        ],
      },
      {
        name: 'Global Education Policy Audit',
        goal: 'Compare attainment outcomes with funded World Bank education projects.',
        steps: [
          { title: 'Check attainment outcomes', detail: 'Compare completion, literacy and enrolment via World Bank/UNESCO.', tool: 'attainment', values: { country: 'IN', indicator: 'SE.TER.ENRR' } },
          { title: 'Inspect World Bank projects', detail: 'Review active funded international education initiatives.', tool: 'worldbank-projects', values: { q: 'education' } },
        ],
      },
    ],
    glossary: [
      { term: 'Gross Enrolment Ratio', meaning: 'Total students enrolled at a level regardless of age as a % of the official school-age population; can exceed 100%.' },
      { term: 'ROR ID', meaning: 'Research Organization Registry persistent identifier uniquely linking universities and research institutes worldwide.' },
      { term: 'UNESCO UIS', meaning: 'UNESCO Institute for Statistics — primary global compiler of comparable education attainment and literacy metrics.' },
      { term: 'R&D Expenditure (% GDP)', meaning: 'Gross domestic spending on research and experimental development across higher ed, government and business.' },
      { term: 'Pupil–Teacher Ratio', meaning: 'Average number of enrolled pupils per full-time-equivalent teacher at a given schooling level.' },
    ],
    aiPrompts: [
      { label: 'Compare global R&D & education spending', prompt: 'Using World Bank and UNESCO UIS indicators (data.worldbank.org), compare government education expenditure (% GDP) and R&D spending across India, the US, Germany and Brazil.' },
      { label: 'How to evaluate online degree ROI', prompt: 'Provide an evidence-based checklist for evaluating university accreditation, career outcomes and tuition payback for postgraduate degrees.' },
      { label: 'Best free MIT Learn STEM pathways', prompt: 'Recommend a structured self-study engineering and AI curriculum using publicly catalogued MIT Learn courses.' },
    ],
  },

  legal: {
    workflows: [
      {
        name: 'US Regulatory & Executive Order Scan',
        goal: 'Track presidential orders, agency rules and codified eCFR text.',
        steps: [
          { title: 'Check Executive Orders', detail: 'Inspect latest presidential executive orders and signing dates.', tool: 'executive-orders', values: { kind: 'executive_order' } },
          { title: 'Search Federal Register notices', detail: 'Review agency proposed rules and comment deadlines.', tool: 'rules' },
          { title: 'Read codified eCFR text', detail: 'Verify the operative Code of Federal Regulations language.', tool: 'regulations', values: { q: 'privacy' } },
        ],
      },
      {
        name: 'UK Legislative & Case Law Trace',
        goal: 'Follow a UK policy from Parliament bill through Statutory Instrument and court archive.',
        steps: [
          { title: 'Track Parliamentary bill stage', detail: 'Verify current House, stage and royal assent status.', tool: 'bills', values: { q: 'education' } },
          { title: 'Read enacted Acts & SIs', detail: 'Open newly published legislation on legislation.gov.uk.', tool: 'uk-legislation', values: { type: 'ukpga' } },
          { title: 'Search court judgments', detail: 'Locate judicial interpretation in The National Archives.', tool: 'judgments', values: { jurisdiction: 'uk' } },
        ],
      },
    ],
    glossary: [
      { term: 'eCFR', meaning: 'Electronic Code of Federal Regulations — continually updated codification of permanent US federal agency rules.' },
      { term: 'Statutory Instrument (UK SI)', meaning: 'Secondary legislation drafted under powers granted by an Act of Parliament, published on legislation.gov.uk.' },
      { term: 'Royal Assent', meaning: 'Formal stage converting a UK Parliamentary bill into an enacted Act of Parliament (commencement may follow later).' },
      { term: 'Executive Order (US)', meaning: 'Signed presidential directive managing federal executive branch operations, published with a sequential EO number in the Federal Register.' },
      { term: 'Citation / Neutral Citation', meaning: 'Standardized court-assigned identifier enabling exact retrieval of a judgment across archives.' },
    ],
    aiPrompts: [
      { label: 'Executive Order vs Federal Rule', prompt: 'Explain the legal difference between a US Presidential Executive Order, a Federal Register proposed rule, and a codified eCFR regulation, citing federalregister.gov.' },
      { label: 'How UK bills become enforceable law', prompt: 'Outline the passage of a UK Parliament bill (bills.parliament.uk) from First Reading to Royal Assent and commencement via Statutory Instrument.' },
      { label: 'Cross-border privacy regulation map', prompt: 'Compare how US federal privacy rules (eCFR), UK data legislation (legislation.gov.uk) and Canadian federal privacy statutes approach consumer consent.' },
    ],
  },

  business: {
    workflows: [
      {
        name: '5-Minute Public Company Financial Audit',
        goal: 'Verify audited SEC XBRL trends, recent 10-K/8-K filings and thematic risk disclosures.',
        steps: [
          { title: 'Chart audited XBRL revenue/EPS', detail: 'Inspect 10-year annual 10-K/20-F GAAP history by ticker.', tool: 'company-financials', values: { ticker: 'NVDA', metric: 'revenue' } },
          { title: 'Search full-text EDGAR disclosures', detail: 'Find exact filings mentioning AI, tariffs or supply risks.', tool: 'sec-fulltext', values: { q: 'artificial intelligence', form: '10-K' } },
          { title: 'Open primary SEC filing', detail: 'Verify accession number, reporting period and primary HTML doc.', tool: 'filings', values: { issuer: '0001045810', form: 'reports' } },
        ],
      },
      {
        name: 'Counterparty & Funding Diligence',
        goal: 'Confirm legal entity status, benchmark YC startups and locate federal grants.',
        steps: [
          { title: 'Verify GLEIF LEI record', detail: 'Check legal name, registered address and active LEI status.', tool: 'entities', values: { q: 'Infosys' } },
          { title: 'Scan open federal grants', detail: 'Identify non-dilutive R&D and innovation grants on Grants.gov.', tool: 'funding', values: { q: 'energy' } },
        ],
      },
    ],
    glossary: [
      { term: 'XBRL Company Facts', meaning: 'Machine-readable US-GAAP / IFRS financial tags submitted to SEC EDGAR in 10-K and 10-Q filings.' },
      { term: 'Form 8-K', meaning: 'Current report public US companies must file within 4 business days of material corporate events.' },
      { term: 'LEI (ISO 17442)', meaning: '20-character global Legal Entity Identifier maintained by GLEIF to verify corporate counterparties.' },
      { term: 'LTV:CAC Ratio', meaning: 'Customer lifetime gross-margin value divided by acquisition cost; >3× is a standard SaaS efficiency benchmark.' },
      { term: 'Accession Number', meaning: 'Unique 18-digit SEC EDGAR identifier pinpointing a specific regulatory filing.' },
    ],
    aiPrompts: [
      { label: 'How to read SEC 10-K risk factors', prompt: 'Explain how analysts use SEC EDGAR full-text search (sec.gov) to spot newly added Risk Factors and accounting footnotes across consecutive 10-K filings.' },
      { label: 'SaaS unit economics benchmarks', prompt: 'Explain healthy ranges for gross margin, LTV:CAC, CAC payback period and cash runway for B2B SaaS startups.' },
      { label: 'KYB verification using GLEIF LEI', prompt: 'Explain how Legal Entity Identifiers (gleif.org) help verify corporate parent-subsidiary structures and registration status.' },
    ],
  },

  economics: {
    workflows: [
      {
        name: 'Macro Cycle & Recession Signal Check',
        goal: 'Pair IMF forward forecasts with Federal Reserve rates and Treasury yield spreads.',
        steps: [
          { title: 'Inspect IMF WEO forecast', detail: 'Chart historical and forward GDP growth or debt % GDP.', tool: 'imf-outlook', values: { country3: 'USA', indicator: 'NGDP_RPCH' } },
          { title: 'Check 10Y–2Y yield spread', detail: 'Examine FRED Treasury spread and Fed Funds policy cycle.', tool: 'macro-benchmarks', values: { series: 'T10Y2Y', period: '5' } },
          { title: 'Inspect US Treasury borrowing rates', detail: 'Compare monthly average interest rates on Bills, Notes and TIPS.', tool: 'treasury-rates', values: { security: 'Treasury Bills' } },
        ],
      },
      {
        name: 'Currency & Cross-Country Comparison',
        goal: 'Track ECB FX trajectories and World Bank national accounts.',
        steps: [
          { title: 'Chart ECB FX history', detail: 'Inspect 90-day or 1-year daily central bank reference rates.', tool: 'fx-history', values: { base: 'USD', target: 'INR', days: '90' } },
          { title: 'Compare World Bank macro series', detail: 'Compare real GDP growth, CPI inflation and unemployment.', tool: 'macro', values: { country: 'IN', indicator: 'NY.GDP.MKTP.KD.ZG' } },
        ],
      },
    ],
    glossary: [
      { term: '10Y–2Y Yield Spread (T10Y2Y)', meaning: 'Difference between 10-year and 2-year US Treasury yields; negative values indicate an inverted yield curve.' },
      { term: 'PCE vs CPI', meaning: 'Personal Consumption Expenditures (BEA, preferred by the Federal Reserve) vs Consumer Price Index (BLS, urban basket).' },
      { term: 'Fisher Real Interest Rate', meaning: 'Exact inflation-adjusted return calculated as (1 + nominal) / (1 + inflation) − 1.' },
      { term: 'IMF WEO', meaning: 'International Monetary Fund World Economic Outlook providing harmonized national macro history and multi-year forecasts.' },
      { term: 'TIPS', meaning: 'Treasury Inflation-Protected Securities whose principal adjusts with US CPI inflation.' },
    ],
    aiPrompts: [
      { label: 'Explain yield curve un-inversion', prompt: 'Using Federal Reserve FRED data concepts (fred.stlouisfed.org), explain why economists monitor both the inversion and subsequent steepening of the 10Y–2Y Treasury spread.' },
      { label: 'Compare IMF growth outlook for major economies', prompt: 'Summarize the key structural drivers behind IMF World Economic Outlook GDP growth divergences between India, the US, Euro Area and China.' },
      { label: 'Debt held by public vs intragovernmental', prompt: 'Explain the difference between US Debt Held by the Public and Intragovernmental Holdings as reported in US Treasury Fiscal Data.' },
    ],
  },

  news: {
    workflows: [
      {
        name: 'Lateral Verification Workflow',
        goal: 'Triangulate a breaking story across independent international wires and fact checkers.',
        steps: [
          { title: 'Compare BBC & UN dispatches', detail: 'Read dated dispatches from primary public broadcasters.', tool: 'dispatches', values: { edition: 'world' } },
          { title: 'Cross-check NPR / Al Jazeera / DW', detail: 'Check regional framing across independent international newsrooms.', tool: 'global-wires', values: { publisher: 'aljazeera' } },
          { title: 'Verify with fact checkers', detail: 'Check Alt News, Full Fact and FactCheck.org investigations.', tool: 'checks' },
        ],
      },
      {
        name: 'Live Crisis & Disaster Monitoring',
        goal: 'Confirm breaking natural disasters with official UN/EC alerts and broadcasts.',
        steps: [
          { title: 'Inspect GDACS hazard alerts', detail: 'Verify official Red/Orange/Green alert severity and location.', tool: 'disaster-alerts', values: { level: 'all' } },
          { title: 'Check regional headlines', detail: 'Filter multi-country Discover editions for corroborated updates.', tool: 'headlines', values: { edition: 'IN' } },
        ],
      },
    ],
    glossary: [
      { term: 'Lateral Reading', meaning: 'Verification practice of leaving a suspicious article to check what independent authoritative sources report about the claim and publisher.' },
      { term: 'GDACS Alert Level', meaning: 'UN/European Commission disaster impact score: Green (low), Orange (moderate), Red (high humanitarian impact).' },
      { term: 'Dateline', meaning: 'Location and date line indicating where a dispatch was actually reported and filed.' },
      { term: 'Wire Service', meaning: 'News organization distributing original, time-stamped factual reporting to broadcasters worldwide.' },
      { term: 'Primary Source Attribution', meaning: 'Direct citation of an official document, study, court record or eyewitness statement rather than secondary commentary.' },
    ],
    aiPrompts: [
      { label: 'How journalists verify viral video', prompt: 'Outline a step-by-step OSINT and lateral-reading checklist used by professional fact-checkers (Full Fact, FactCheck.org, BBC Verify) to authenticate breaking news.' },
      { label: 'Compare global news coverage framing', prompt: 'Explain how reading multiple international public wires (BBC, UN News, NPR, DW, Al Jazeera) reduces single-market editorial blind spots.' },
      { label: 'Understanding GDACS disaster alerts', prompt: 'Explain how the UN/EC GDACS system calculates Red, Orange and Green alert scores for earthquakes, tropical cyclones and floods.' },
    ],
  },

  travel: {
    workflows: [
      {
        name: 'Pre-Booking Trip Checklist',
        goal: 'Check advisories, national holidays, local costs and exact-date fares before paying.',
        steps: [
          { title: 'Read FCDO destination advisory', detail: 'Check entry rules, passport validity and regional warnings.', tool: 'travel-advice', values: { destination: 'japan' } },
          { title: 'Check public holidays', detail: 'Spot national holidays that spike hotel fares or close banks.', tool: 'public-holidays', values: { country: 'JP', year: '2026' } },
          { title: 'Inspect arrival essentials', detail: 'Review local airports, FX rate, timezone and 3-day weather.', tool: 'trip-essentials', values: { place: 'Tokyo', base: 'USD' } },
        ],
      },
      {
        name: 'Day-of-Travel Live Operations',
        goal: 'Track live flights, airport departure boards and ground transit connections.',
        steps: [
          { title: 'Check flight status', detail: 'Verify scheduled vs actual departure, terminal and gate.', tool: 'flight-status' },
          { title: 'Inspect airport board', detail: 'See broader delays affecting departures or arrivals.', tool: 'airport-board', values: { airport: 'DEL', direction: 'departures' } },
          { title: 'Verify rail & road conditions', detail: 'Check passenger rail connections or local traffic disruptions.', tool: 'rail-journeys' },
        ],
      },
    ],
    glossary: [
      { term: 'IATA Code', meaning: '3-letter airport identifier (e.g., DEL, LHR, HND, JFK) used for flight routing and ticketing.' },
      { term: 'ADS-B (OpenSky)', meaning: 'Automatic Dependent Surveillance–Broadcast radio telemetry transmitted by aircraft showing live position and altitude.' },
      { term: 'Published vs Quote Fare', meaning: 'Published calendar fares show observed reference prices; live quotes confirm exact-date seller availability.' },
      { term: 'Codeshare Flight', meaning: 'Flight marketed under one airline’s flight number while physically operated by a partner carrier.' },
      { term: 'Regional Holiday', meaning: 'Public holiday observed only in specific provinces/states rather than nationwide.' },
    ],
    aiPrompts: [
      { label: 'Smart international layover planning', prompt: 'Explain minimum connection times, separate-ticket misconnection risks and visa-transit rules travellers should check before booking multi-leg international flights.' },
      { label: 'Avoid hidden airline fare fees', prompt: 'Break down what to compare beyond base ticket price: carry-on rules, seat selection, change fees and dynamic currency conversion.' },
      { label: 'Best practices for emergency travel alerts', prompt: 'Explain how to interpret UK FCDO and official consular travel advisories alongside local transit and weather alerts.' },
    ],
  },

  shopping: {
    workflows: [
      {
        name: 'Pre-Purchase Safety & Value Audit',
        goal: 'Check product recalls, inflation trends and normalized unit value before buying.',
        steps: [
          { title: 'Check CPSC product recalls', detail: 'Search brand or model for fire, battery or injury hazards.', tool: 'product-recalls', values: { window: '365' } },
          { title: 'Check FDA health device recalls', detail: 'Verify personal health & wellness devices for FDA notices.', tool: 'device-recalls', values: { risk: 'Class I' } },
          { title: 'Inspect category CPI trend', detail: 'See whether electronics, apparel or used-car prices are rising or falling.', tool: 'consumer-prices', values: { series: 'CUSR0000SEEE01', period: '5' } },
        ],
      },
      {
        name: 'Retailer Variant & Book Comparison',
        goal: 'Compare actual variant stock, pricing and ISBN editions.',
        steps: [
          { title: 'Inspect retailer offers', detail: 'Compare real variant pricing and availability in store currency.', tool: 'offers' },
          { title: 'Verify book editions & ISBNs', detail: 'Compare publisher editions via Open Library.', tool: 'books', values: { q: 'design' } },
        ],
      },
    ],
    glossary: [
      { term: 'Shrinkflation', meaning: 'Reducing package weight, volume or count while keeping sticker price steady — detectable via normalized unit price.' },
      { term: 'CPSC Remedy', meaning: 'Official manufacturer resolution for a recalled consumer product: full refund, free replacement or repair kit.' },
      { term: 'CPI Category Index', meaning: 'Bureau of Labor Statistics monthly price index tracking inflation for specific household goods.' },
      { term: 'ISBN-13', meaning: '13-digit International Standard Book Number uniquely identifying a specific edition and binding.' },
      { term: 'Variant Availability', meaning: 'Stock status at the specific SKU/configuration level rather than the parent product page.' },
    ],
    aiPrompts: [
      { label: 'Spot shrinkflation & fake discounts', prompt: 'Give shoppers a practical framework to detect shrinkflation, inflated anchor prices and hidden checkout fees using unit-price math and BLS CPI benchmarks.' },
      { label: 'What to do if a product is recalled', prompt: 'Explain how US CPSC recalls (cpsc.gov) work, how to match model numbers and what consumer remedies manufacturers must provide.' },
      { label: 'Compare electronics vs apparel inflation', prompt: 'Explain why US BLS CPI indices for computers/electronics often trend downward (hedonic quality adjustment) while services and groceries rise.' },
    ],
  },

  sports: {
    workflows: [
      {
        name: 'Matchday & Championship Tracker',
        goal: 'Follow live scores, upcoming team schedules and F1 title battles.',
        steps: [
          { title: 'Open live scoreboard', detail: 'Track in-play and final scores across football and US leagues.', tool: 'scores' },
          { title: 'Inspect team calendar', detail: 'See upcoming venues, opponents and season results.', tool: 'team-calendar', values: { team: 'soccer/eng.1/359', status: 'upcoming' } },
          { title: 'Check Formula 1 standings', detail: 'Compare driver points, wins and constructor rankings.', tool: 'formula1', values: { board: 'drivers' } },
        ],
      },
      {
        name: 'League & Cricket Deep Dive',
        goal: 'Combine standings tables with cricket scorecards and Elo projections.',
        steps: [
          { title: 'Inspect league standings', detail: 'Review goal difference, win records and points per game.', tool: 'standings' },
          { title: 'Check ESPNcricinfo fixtures', detail: 'Follow international and domestic cricket matches.', tool: 'cricket' },
        ],
      },
    ],
    glossary: [
      { term: 'Elo Rating', meaning: 'Skill rating system predicting head-to-head win probability where a 100-point gap implies ~64% win expectation.' },
      { term: 'Points Per Game (PPG)', meaning: 'Total points divided by matches played — essential when clubs have games in hand.' },
      { term: 'Constructor Standings (F1)', meaning: 'Formula 1 team championship combining points scored by both drivers across every Grand Prix and Sprint.' },
      { term: 'In-Play vs Final Status', meaning: 'Live provider match state distinguishing active play from officially confirmed final scores.' },
      { term: 'Fixture Congestion', meaning: 'Compressed schedule of domestic and continental matches affecting squad rotation and win probability.' },
    ],
    aiPrompts: [
      { label: 'How Elo ratings outperform raw standings', prompt: 'Explain how Elo win-probability models adjust for strength of schedule compared with raw league table standings.' },
      { label: 'Formula 1 points & sprint format explained', prompt: 'Explain the current Formula 1 driver and constructor championship points scoring rules, sprint weekends and tiebreaker criteria.' },
      { label: 'Cricket formats & net run rate math', prompt: 'Explain how Net Run Rate (NRR) is calculated in ODI and T20 cricket tournaments and why wickets lost impact all-out innings.' },
    ],
  },

  'real-estate': {
    workflows: [
      {
        name: 'Home-Buying Affordability & Cycle Audit',
        goal: 'Evaluate national price momentum, housing supply, mortgage rates and true loan cost.',
        steps: [
          { title: 'Check weekly mortgage rates', detail: 'Inspect Freddie Mac 30y/15y benchmarks and amortization.', tool: 'mortgages', values: { series: 'MORTGAGE30US', period: '5' } },
          { title: 'Inspect housing supply & median price', detail: 'Track Census housing starts, active listings and months of supply.', tool: 'housing-supply', values: { series: 'MSPUS', period: '10' } },
          { title: 'Compare house price indices', detail: 'Check Case-Shiller US or BIS international indices (India/UK/CA/FR).', tool: 'houseprices' },
        ],
      },
      {
        name: 'Comparable Deed Verification',
        goal: 'Check actual recorded sales instead of listing estimates.',
        steps: [
          { title: 'Search NYC rolling sales', detail: 'Inspect recorded borough transfers, dates and sale consideration.', tool: 'sales' },
          { title: 'Compare rent inflation CPI', detail: 'Benchmark Rent of Primary Residence CPI against purchase prices.', tool: 'housing-supply', values: { series: 'CUSR0000SEHA', period: '5' } },
        ],
      },
    ],
    glossary: [
      { term: 'Case-Shiller Index', meaning: 'Repeat-sales residential home price index measuring price changes on identical single-family homes over time.' },
      { term: 'Months of Supply (MSACSR)', meaning: 'Ratio of homes for sale to current monthly sales pace; 4–6 months is historically considered balanced.' },
      { term: 'Price-to-Rent Ratio', meaning: 'Median home price divided by annual comparable rent; ratios >20 typically favor renting unless appreciation is high.' },
      { term: 'PMMS (Freddie Mac)', meaning: 'Primary Mortgage Market Survey publishing weekly US average 30-year and 15-year fixed mortgage rates.' },
      { term: 'PITI + HOA', meaning: 'Principal, Interest, Property Taxes, Homeowners Insurance and Association fees — true monthly housing cost.' },
    ],
    aiPrompts: [
      { label: 'Read housing starts & supply signals', prompt: 'Explain how real estate economists interpret Housing Starts (HOUST), Monthly Supply (MSACSR) and Case-Shiller indices from FRED together.' },
      { label: '15-year vs 30-year mortgage trade-offs', prompt: 'Compare total interest paid, cash-flow flexibility and opportunity cost between 15-year and 30-year fixed mortgages.' },
      { label: 'Global BIS residential property trends', prompt: 'Explain how the Bank for International Settlements (BIS) residential property price indices compare housing cycles across India, the UK, Canada and the US.' },
    ],
  },

  weather: {
    workflows: [
      {
        name: 'Severe Weather & Flood Readiness Check',
        goal: 'Combine official weather alerts, river flow forecasts and satellite imagery.',
        steps: [
          { title: 'Check active NWS severe alerts', detail: 'Filter Extreme & Severe warnings by US state.', tool: 'weather-alerts', values: { severity: 'Extreme,Severe' } },
          { title: 'Inspect 14-day river flow', detail: 'Check GloFAS river discharge (m³/s) vs ensemble mean.', tool: 'river-discharge', values: { place: 'New Delhi', region: 'IN' } },
          { title: 'Verify NASA MODIS satellite', detail: 'Inspect live cloud systems and storm structure from orbit.', tool: 'satellite' },
        ],
      },
      {
        name: 'Health, UV & Coastal Planning',
        goal: 'Check air quality particles, peak UV index and coastal wave height.',
        steps: [
          { title: 'Check hourly PM2.5 & AQI', detail: 'Inspect CAMS fine-particle and ozone concentrations.', tool: 'air-quality', values: { place: 'New Delhi', region: 'IN', measure: 'pm2_5' } },
          { title: 'Review 7-day UV & wind extremes', detail: 'Spot peak UV index, rainfall and max wind gusts.', tool: 'uv-extremes', values: { place: 'Mumbai', region: 'IN', measure: 'uv_index_max' } },
          { title: 'Check marine wave height', detail: 'Inspect hourly significant wave and swell height.', tool: 'marine-forecast', values: { place: 'Mumbai', region: 'IN' } },
        ],
      },
    ],
    glossary: [
      { term: 'PM2.5 (µg/m³)', meaning: 'Fine inhalable airborne particles ≤2.5 micrometers capable of penetrating deep into lungs and bloodstream.' },
      { term: 'Dew Point (°C)', meaning: 'Temperature at which air saturates; dew points above 20°C feel muggy and above 24°C cause severe heat stress.' },
      { term: 'Significant Wave Height', meaning: 'Mean height of the highest one-third of ocean waves; individual rogue waves can reach ~1.8–2× this figure.' },
      { term: 'Watch vs Warning (NWS)', meaning: 'Watch means hazardous weather is possible; Warning means it is imminent or already occurring — act immediately.' },
      { term: 'GloFAS River Discharge', meaning: 'Global Flood Awareness System hydrological forecast measuring river flow volume in cubic meters per second (m³/s).' },
    ],
    aiPrompts: [
      { label: 'Why dew point beats relative humidity', prompt: 'Explain why meteorologists rely on Dew Point and NOAA Heat Index rather than relative humidity alone to assess dangerous heat stress.' },
      { label: 'European AQI vs US EPA AQI', prompt: 'Compare how European AQI (CAMS) and US EPA AQI classify PM2.5 and ozone concentrations in µg/m³.' },
      { label: 'Reading NASA MODIS satellite imagery', prompt: 'Explain how to distinguish dense storm clouds, wildfire smoke plumes and dust storms in NASA Worldview Terra MODIS corrected reflectance.' },
    ],
  },

  environment: {
    workflows: [
      {
        name: 'Global Environmental Risk & Flood Audit',
        goal: 'Monitor active natural events, river flood discharge and regional warnings.',
        steps: [
          { title: 'Inspect NASA EONET events', detail: 'Track open wildfires, volcanoes and severe storms with geometry.', tool: 'natural-events', values: { category: 'wildfires', status: 'open' } },
          { title: 'Check global river flow', detail: 'Compare 14-day GloFAS discharge against ensemble mean.', tool: 'river-discharge', values: { place: 'Patna', region: 'IN' } },
          { title: 'Review UK & GDACS flood alerts', detail: 'Check official Environment Agency and UN/EC alerts.', tool: 'flood-warnings', values: { severity: '2' } },
        ],
      },
      {
        name: 'Climate, Land & SDG Policy Review',
        goal: 'Connect Mauna Loa CO₂ baseline to protected land indicators and UN SDGs.',
        steps: [
          { title: 'Inspect Mauna Loa CO₂', detail: 'Review NOAA monthly atmospheric CO₂ concentration (ppm).', tool: 'climate' },
          { title: 'Check protected land & forests', detail: 'Chart World Bank forest area and terrestrial protected area %.', tool: 'forests', values: { country: 'IN', indicator: 'ER.LND.PTLD.ZS' } },
          { title: 'Review UN SDG targets', detail: 'Inspect official UN Sustainable Development Goals.', tool: 'un-sdgs', values: { q: 'climate' } },
        ],
      },
    ],
    glossary: [
      { term: 'Atmospheric CO₂ (ppm)', meaning: 'Parts per million of carbon dioxide in dry air measured continuously at NOAA’s Mauna Loa Observatory since 1958.' },
      { term: 'EONET Geometry', meaning: 'Time-stamped geographic coordinates (point or polygon) tracking how an active wildfire or storm moves.' },
      { term: 'GBIF Taxon Key', meaning: 'Global Biodiversity Information Facility standardized identifier for verified biological species.' },
      { term: 'tCO₂e', meaning: 'Metric tonnes of carbon dioxide equivalent normalizing greenhouse gases by their global warming potential.' },
      { term: 'UN SDGs', meaning: '17 United Nations Sustainable Development Goals adopted as global benchmarks for climate, ecosystems and equity.' },
    ],
    aiPrompts: [
      { label: 'Why Mauna Loa CO₂ has a seasonal sawtooth', prompt: 'Explain the Keeling Curve at NOAA Mauna Loa Observatory (gml.noaa.gov) and why atmospheric CO₂ rises and falls each year.' },
      { label: 'How GloFAS predicts river flooding', prompt: 'Explain how the Copernicus/ECMWF Global Flood Awareness System (GloFAS) models river discharge in m³/s and ensemble return periods.' },
      { label: 'Biodiversity data quality in GBIF', prompt: 'Explain how ecologists filter GBIF taxonomic and occurrence records for sampling bias and coordinate precision.' },
    ],
  },

  agriculture: {
    workflows: [
      {
        name: 'Weekly Agronomy & Irrigation Planning',
        goal: 'Use ET₀, soil moisture and rainfall forecasts to schedule efficient irrigation.',
        steps: [
          { title: 'Inspect local ET₀ & soil moisture', detail: 'Read 7-day Open-Meteo Agro evapotranspiration and soil temp.', tool: 'agro-weather', values: { place: 'Ludhiana', region: 'IN', measure: 'et0_fao_evapotranspiration' } },
          { title: 'Check FAO crop terminology', detail: 'Review standardized agronomic definitions via FAO AGROVOC.', tool: 'crops', values: { q: 'wheat' } },
          { title: 'Compare national cereal yields', detail: 'Benchmark historical kg/ha cereal yields via World Bank.', tool: 'yields', values: { country: 'IN', indicator: 'AG.YLD.CREL.KG' } },
        ],
      },
      {
        name: 'Global Commodity & Input Market Check',
        goal: 'Pair IMF monthly staple prices with exchange-traded futures.',
        steps: [
          { title: 'Inspect IMF staple benchmarks', detail: 'Chart multi-year maize, wheat, rice, soybean, coffee, sugar or cocoa.', tool: 'staple-prices', values: { series: 'PWHEAMTUSDM', period: '5' } },
          { title: 'Check CBOT/ICE futures', detail: 'Inspect live exchange-traded grain and coffee contract trends.', tool: 'agprices' },
        ],
      },
    ],
    glossary: [
      { term: 'FAO ET₀ (mm/day)', meaning: 'Reference crop evapotranspiration calculated via the FAO Penman–Monteith equation representing atmospheric water demand.' },
      { term: 'Crop Coefficient (Kc)', meaning: 'Growth-stage multiplier converting reference ET₀ into actual crop water need (ETc = ET₀ × Kc).' },
      { term: 'Surface Soil Moisture (m³/m³)', meaning: 'Volumetric water content in the top soil layer; critical for germination and irrigation timing.' },
      { term: 'Basis (Commodity)', meaning: 'Difference between local physical cash price paid to farmers and benchmark exchange futures.' },
      { term: 'Cereal Yield (kg/ha)', meaning: 'Harvested grain weight per hectare, tracking agronomy productivity and weather shocks over time.' },
    ],
    aiPrompts: [
      { label: 'How to schedule irrigation with FAO ET₀', prompt: 'Explain the FAO-56 Penman–Monteith ET₀ × Kc irrigation method and typical Kc values across wheat, rice and maize growth stages.' },
      { label: 'Why cocoa & coffee prices spike', prompt: 'Using IMF commodity benchmarks (imf.org), explain the climate, supply-concentration and inventory drivers behind global cocoa and Arabica coffee volatility.' },
      { label: 'Soil moisture vs rainfall for crop yield', prompt: 'Explain why root-zone soil moisture and solar radiation are often better predictors of crop stress than headline precipitation totals.' },
    ],
  },

  energy: {
    workflows: [
      {
        name: 'Clean-Load & Grid Decarbonization Check',
        goal: 'Identify lowest-carbon electricity windows and live European renewable share.',
        steps: [
          { title: 'Check GB carbon intensity', detail: 'Inspect half-hourly gCO₂/kWh actual & forecast windows.', tool: 'carbon-intensity' },
          { title: 'Inspect European power mix', detail: 'Check live solar, wind, hydro, nuclear and gas MW share.', tool: 'eu-power-mix', values: { country: 'de' } },
          { title: 'Check day-ahead wholesale prices', detail: 'Spot low or negative bidding-zone electricity hours.', tool: 'power', values: { zone: 'DE-LU' } },
        ],
      },
      {
        name: 'Fossil Fuel & Transition Benchmark',
        goal: 'Compare EIA crude/gas prices with long-term renewable electricity output.',
        steps: [
          { title: 'Inspect EIA fuel benchmarks', detail: 'Chart Brent crude, Henry Hub gas and retail gasoline.', tool: 'fuel-prices', values: { series: 'DCOILBRENTEU', period: '5' } },
          { title: 'Compare renewable electricity %', detail: 'Track national renewable output share via World Bank.', tool: 'renewables', values: { country: 'IN', indicator: 'EG.ELC.RNEW.ZS' } },
        ],
      },
    ],
    glossary: [
      { term: 'Carbon Intensity (gCO₂/kWh)', meaning: 'Grams of CO₂ emitted per kilowatt-hour of electricity generated on a grid during a given interval.' },
      { term: 'Day-Ahead Bidding Zone', meaning: 'Wholesale electricity market where next-day hourly delivery prices clear based on supply merit order.' },
      { term: 'Negative Electricity Prices', meaning: 'Hours when high solar/wind output exceeds grid demand and export capacity, causing wholesale prices to dip below zero.' },
      { term: 'MMBtu', meaning: 'One million British thermal units — standard pricing unit for Henry Hub US natural gas.' },
      { term: 'Capacity Factor', meaning: 'Ratio of actual electricity produced over a period to maximum nameplate output running 100% of the time.' },
    ],
    aiPrompts: [
      { label: 'Explain negative European power prices', prompt: 'Using Fraunhofer ISE Energy-Charts concepts (energy-charts.info), explain why solar and wind surges trigger negative day-ahead wholesale prices and how grid batteries profit.' },
      { label: 'Carbon-aware EV & data center scheduling', prompt: 'Explain how shifting flexible loads using live NESO Carbon Intensity (carbonintensity.org.uk) cuts operational Scope 2 emissions.' },
      { label: 'Brent vs WTI vs Henry Hub', prompt: 'Explain the structural differences between Brent crude, WTI crude and Henry Hub natural gas benchmarks tracked by the US EIA.' },
    ],
  },

  automotive: {
    workflows: [
      {
        name: 'Pre-Purchase Used Vehicle 4-Point Audit',
        goal: 'Decode VIN specs, verify 5-star crash ratings, check recalls and inspect owner complaints.',
        steps: [
          { title: 'Decode the 17-char VIN', detail: 'Confirm assembly plant, trim, powertrain and driver-assist tech.', tool: 'vin-decoder', values: { vin: '5YJ3E1EA1PF000001' } },
          { title: 'Inspect 5-star NCAP ratings', detail: 'Check overall, frontal, side and rollover risk scores.', tool: 'safety-ratings', values: { year: '2024', make: 'Tesla', model: 'Model 3' } },
          { title: 'Check official NHTSA recalls', detail: 'Verify safety recall campaigns and manufacturer remedies.', tool: 'recalls', values: { year: '2024', make: 'Tesla', model: 'Model 3' } },
          { title: 'Scan owner complaints', detail: 'Look for recurring component issues in NHTSA ODI filings.', tool: 'owner-reports', values: { year: '2024', make: 'Tesla', model: 'Model 3' } },
        ],
      },
      {
        name: 'EV vs Hybrid Efficiency Check',
        goal: 'Compare official US DOE EPA ratings and calculate 5-year running savings.',
        steps: [
          { title: 'Inspect EPA vehicle specs', detail: 'Check MPGe, combined MPG and electric range by model year.', tool: 'efficiency' },
          { title: 'Browse NHTSA model directory', detail: 'List all official manufacturer models for a given year.', tool: 'modelslist' },
        ],
      },
    ],
    glossary: [
      { term: 'VIN (17 Characters)', meaning: 'ISO 3779 Vehicle Identification Number encoding manufacturer, attributes, check digit, model year and plant (never uses I, O or Q).' },
      { term: 'NHTSA NCAP 5-Star', meaning: 'US federal New Car Assessment Program crashworthiness ratings across frontal, side and rollover tests.' },
      { term: 'MPGe', meaning: 'Miles Per Gallon Equivalent — EPA efficiency metric equating 33.7 kWh of electrical energy to one gallon of gasoline.' },
      { term: 'ODI Complaint Number', meaning: 'NHTSA Office of Defects Investigation tracking ID for consumer-submitted safety reports.' },
      { term: 'Rollover Possibility (%)', meaning: 'Measured statistical risk of a vehicle rolling over in a single-vehicle loss-of-control event.' },
    ],
    aiPrompts: [
      { label: 'Complete used-car safety inspection guide', prompt: 'Give a step-by-step pre-purchase guide combining NHTSA VIN decoding (vpic.nhtsa.dot.gov), NCAP crash ratings, open recall checks and physical inspection.' },
      { label: 'How cold weather impacts EV range', prompt: 'Explain why real-world EV efficiency differs from US DOE EPA ratings in winter and high-speed highway driving.' },
      { label: 'Understanding NHTSA recalls vs TSBs', prompt: 'Explain the legal and cost difference between a mandatory NHTSA safety recall and a manufacturer Technical Service Bulletin (TSB).' },
    ],
  },

  space: {
    workflows: [
      {
        name: 'Solar Storm & Aurora Readiness Check',
        goal: 'Monitor NOAA geomagnetic Kp indices, active solar alerts and orbital telemetry.',
        steps: [
          { title: 'Check live Planetary Kp & alerts', detail: 'Track 3-hour geomagnetic Kp chart and active NOAA storm warnings.', tool: 'space-weather' },
          { title: 'Inspect civilian satellite orbits', detail: 'View CelesTrak orbital elements for space stations and weather sats.', tool: 'satellites', values: { group: 'stations' } },
        ],
      },
      {
        name: 'Launch & Deep-Space Mission Brief',
        goal: 'Follow upcoming launches, spacewalks and confirmed exoplanet discoveries.',
        steps: [
          { title: 'Check launch calendar', detail: 'Track upcoming global launch windows and agency status.', tool: 'launches' },
          { title: 'Track spaceflight events', detail: 'Follow upcoming EVAs, dockings and landings with webcasts.', tool: 'space-events' },
          { title: 'Explore confirmed exoplanets', detail: 'Filter NASA Exoplanet Archive by discovery method.', tool: 'exoplanets', values: { method: 'Transit' } },
        ],
      },
    ],
    glossary: [
      { term: 'Planetary Kp Index (0–9)', meaning: '3-hour global geomagnetic activity measure; Kp 5 = G1 minor storm, Kp 7 = G3 strong storm, Kp 9 = G5 extreme storm.' },
      { term: 'TLE / GP Epoch', meaning: 'Reference timestamp of a satellite’s Two-Line Orbital Elements; older epochs drift due to atmospheric drag.' },
      { term: 'Transit Method', meaning: 'Exoplanet detection technique measuring tiny periodic dips in host-star brightness as a planet crosses in front.' },
      { term: 'GEO (35,786 km)', meaning: 'Geostationary equatorial orbit where a satellite’s 24-hour orbital period matches Earth’s rotation.' },
      { term: 'NET (No Earlier Than)', meaning: 'Launch schedule notation indicating the earliest feasible liftoff date pending range and hardware readiness.' },
    ],
    aiPrompts: [
      { label: 'How G1–G5 geomagnetic storms affect Earth', prompt: 'Using NOAA SWPC scales (swpc.noaa.gov), explain how G1 through G5 geomagnetic storms affect satellites, GPS/GNSS, power grids and aurora latitude.' },
      { label: 'Compare LEO, MEO and GEO satellites', prompt: 'Compare orbital speed, latency, coverage footprint and lifespan across Low Earth Orbit, Medium Earth Orbit and Geostationary satellites.' },
      { label: 'Transit vs Radial Velocity exoplanets', prompt: 'Explain what physical properties astronomers learn from Transit vs Radial Velocity observations in the NASA Exoplanet Archive.' },
    ],
  },

  developer: {
    workflows: [
      {
        name: 'Dependency Provenance & Security Audit',
        goal: 'Audit an open-source dependency for CVEs, adoption velocity and yanked builds.',
        steps: [
          { title: 'Audit CVEs in OpenSSF OSV', detail: 'Check npm, PyPI, Go, Rust or Maven packages for patched versions.', tool: 'vuln-scanner', values: { ecosystem: 'npm', pkg: 'lodash' } },
          { title: 'Check 30-day npm adoption', detail: 'Inspect daily download velocity to spot abandoned or surging libs.', tool: 'npm-trends', values: { pkg: 'react' } },
          { title: 'Inspect PyPI checksums & yanked status', detail: 'Check Python version requirements and SHA-256 digests.', tool: 'python-packages', values: { package: 'requests' } },
        ],
      },
      {
        name: 'Ecosystem & Web Standards Lookup',
        goal: 'Compare GitHub repositories, Rust crates and canonical MDN Web Docs.',
        steps: [
          { title: 'Search GitHub repositories', detail: 'Check licences, stars and recent commit activity.', tool: 'repos', values: { q: 'react', order: 'stars' } },
          { title: 'Explore Rust crates', detail: 'Inspect latest stable crate versions and docs.rs links.', tool: 'rust-crates', values: { q: 'tokio', sort: 'downloads' } },
          { title: 'Verify Web APIs on MDN', detail: 'Read authoritative MDN Web Docs specifications.', tool: 'docs', values: { q: 'fetch' } },
        ],
      },
    ],
    glossary: [
      { term: 'OSV (OpenSSF)', meaning: 'Open Source Vulnerability schema and database aggregating advisories across npm, PyPI, Go, crates.io, Maven and more.' },
      { term: 'Yanked Release', meaning: 'Published package version flagged on PyPI/crates.io to discourage new installs due to critical bugs or security flaws.' },
      { term: 'CIDR Block (/22, /24)', meaning: 'Classless Inter-Domain Routing notation defining network prefix bits and available IPv4 host capacity.' },
      { term: 'SHA-256 Digest', meaning: 'Cryptographic hash verifying an artifact has not been tampered with since upload; does not itself audit source logic.' },
      { term: 'Transitive Dependency', meaning: 'Indirect library pulled in by one of your direct dependencies — a primary vector for supply-chain attacks.' },
    ],
    aiPrompts: [
      { label: 'Hardening CI/CD against supply-chain attacks', prompt: 'Outline practical lockfile pinning, OSV vulnerability scanning (osv.dev) and provenance attestation steps for Node.js, Python and Rust CI pipelines.' },
      { label: 'Evaluate open-source library health', prompt: 'Give a quantitative checklist for assessing whether an npm, PyPI or crates.io package is safe and actively maintained before adopting it.' },
      { label: 'IPv4 CIDR subnetting for cloud VPCs', prompt: 'Explain best practices for sizing AWS/GCP VPC subnets using CIDR blocks without running out of private IP addresses.' },
    ],
  },

  academic: {
    workflows: [
      {
        name: 'Citation Integrity & Retraction Audit',
        goal: 'Ensure every paper in your bibliography is clean, cited accurately and exported to RIS/BibTeX.',
        steps: [
          { title: 'Check retractions & corrections', detail: 'Search Crossref / Retraction Watch notices linked to target DOIs.', tool: 'publication-updates', values: { kind: 'retraction' } },
          { title: 'Search peer-reviewed DOIs', detail: 'Inspect citation counts and export RIS or BibTeX from Details.', tool: 'papers', values: { q: 'renewable energy', sort: 'cited' } },
          { title: 'Verify journal ISSN', detail: 'Confirm publisher and indexed work count on Crossref.', tool: 'journals', values: { q: 'physics' } },
        ],
      },
      {
        name: 'Cross-Disciplinary Literature Discovery',
        goal: 'Combine fast arXiv preprints with PubMed / Europe PMC life-science literature.',
        steps: [
          { title: 'Search arXiv preprints', detail: 'Filter AI, ML, physics, math or q-bio preprints with direct PDFs.', tool: 'preprints', values: { q: 'large language model', category: 'cs.AI', sort: 'recent' } },
          { title: 'Search PubMed & Europe PMC', detail: 'Inspect biomedical abstracts and journal metadata.', tool: 'biomed', values: { q: 'public health' } },
        ],
      },
    ],
    glossary: [
      { term: 'DOI (Digital Object Identifier)', meaning: 'Persistent, resolvable identifier (e.g. 10.1038/...) linking permanently to a scholarly publication.' },
      { term: 'Expression of Concern', meaning: 'Editorial notice alerting readers to serious unresolved integrity questions about a published study.' },
      { term: 'RIS & BibTeX', meaning: 'Standard bibliographic formats imported directly into Zotero, Mendeley, EndNote and LaTeX manuscripts.' },
      { term: 'ISSN', meaning: '8-digit International Standard Serial Number uniquely identifying a registered academic journal.' },
      { term: 'Margin of Error (Cochran)', meaning: 'Half-width of a confidence interval determined by sample size n and chosen confidence level (e.g. 95% ±5%).' },
    ],
    aiPrompts: [
      { label: 'Detecting predatory journals', prompt: 'Provide a rigorous checklist for distinguishing legitimate peer-reviewed journals (verified via Crossref ISSN and PubMed indexing) from predatory publishers.' },
      { label: 'How retractions propagate in citations', prompt: 'Explain why retracted papers continue to be cited and how researchers audit references using Crossref Retraction Watch metadata.' },
      { label: 'Designing statistically powered surveys', prompt: 'Explain the relationship between confidence level, margin of error, population size and non-response bias in academic study design.' },
    ],
  },

  entertainment: {
    workflows: [
      {
        name: 'Open Cultural & Media Discovery',
        goal: 'Explore verified films, music credits, podcasts and museum artworks in one place.',
        steps: [
          { title: 'Explore museum artworks', detail: 'Browse Art Institute of Chicago high-res IIIF works and provenance.', tool: 'artworks', values: { q: 'monet' } },
          { title: 'Discover podcasts & RSS feeds', detail: 'Find shows with episode counts and open RSS feed URLs.', tool: 'podcasts', values: { q: 'technology' } },
          { title: 'Check broadcast TV schedule', detail: 'Browse today’s episodes across US, UK, CA, AU, FR, DE and JP.', tool: 'tv-guide', values: { countryCode: 'GB' } },
        ],
      },
      {
        name: 'Credits & Catalogue Verification',
        goal: 'Verify original film metadata, recording releases and creator profiles.',
        steps: [
          { title: 'Verify film records (Wikidata)', detail: 'Check release dates, directors and structured catalogue IDs.', tool: 'movies', values: { q: 'Interstellar' } },
          { title: 'Inspect music recordings', detail: 'Compare Apple Music and MusicBrainz release metadata.', tool: 'music', values: { q: 'Adele' } },
        ],
      },
    ],
    glossary: [
      { term: 'IIIF (Art Imagery)', meaning: 'International Image Interoperability Framework enabling open high-resolution zoomable museum artwork viewing.' },
      { term: 'Provenance', meaning: 'Documented ownership, exhibition and curatorial history verifying an artwork’s authenticity.' },
      { term: 'Podcast RSS Feed', meaning: 'Open XML syndication feed enabling listening in any podcast client without platform lock-in.' },
      { term: 'MusicBrainz MBID', meaning: 'Open-encyclopedia persistent UUID identifying recordings, releases and artists.' },
      { term: 'Cost Per Watch Hour', meaning: 'Monthly subscription price divided by hours actually watched — reveals underused streaming plans.' },
    ],
    aiPrompts: [
      { label: 'Public domain & CC0 museum art guide', prompt: 'Explain how creators can verify CC0 / public domain museum imagery (such as Art Institute of Chicago IIIF works) for safe commercial and educational reuse.' },
      { label: 'Why open RSS matters for podcasts', prompt: 'Explain how open podcast RSS feeds differ from platform-exclusive audio and why RSS preserves listener portability.' },
      { label: 'Audit streaming subscription fatigue', prompt: 'Suggest a practical rotation strategy for managing multiple video and audio subscriptions based on cost per hour watched.' },
    ],
  },

  food: {
    workflows: [
      {
        name: 'Packaged Food Safety & Label Check',
        goal: 'Inspect nutrition per 100g, verify recalls and compare grocery inflation.',
        steps: [
          { title: 'Inspect barcode nutrition', detail: 'Check per-100g macros, sugar, sodium and ingredients via Open Food Facts.', tool: 'nutrition', values: { barcode: '3017620422003' } },
          { title: 'Check FDA Class I food recalls', detail: 'Verify allergen and pathogen recalls by brand and lot.', tool: 'food-recalls', values: { risk: 'Class I' } },
          { title: 'Track grocery price inflation', detail: 'Inspect official US BLS CPI across meats, dairy, produce and bakery.', tool: 'food-prices', values: { series: 'CUSR0000SAF11', period: '5' } },
        ],
      },
      {
        name: 'Global Dish & Cooking Workflow',
        goal: 'Find measured international recipes, scale servings and calculate macro splits.',
        steps: [
          { title: 'Explore world dishes', detail: 'Read full ingredients, steps, photos and videos from TheMealDB.', tool: 'dish-recipes', values: { q: 'curry' } },
          { title: 'Consult Wikibooks Cookbook', detail: 'Cross-check technique references and ingredient substitutions.', tool: 'recipes', values: { q: 'rice' } },
        ],
      },
    ],
    glossary: [
      { term: 'Per-100g Normalization', meaning: 'Standardized nutrition basis eliminating misleading serving-size manipulation across brands.' },
      { term: 'Undeclared Allergen Recall', meaning: 'Leading cause of FDA Class I food recalls when milk, peanuts, soy, wheat or sesame are omitted from packaging.' },
      { term: 'Macro Energy Density', meaning: 'Caloric values per gram: Protein = 4 kcal, Carbohydrates = 4 kcal, Dietary Fat = 9 kcal.' },
      { term: 'Food at Home vs Away CPI', meaning: 'US BLS distinction tracking grocery supermarket inflation separately from restaurant dining prices.' },
      { term: 'Best-By vs Use-By Date', meaning: 'Best-By reflects peak quality; Use-By / lot codes matter for safety and recall verification.' },
    ],
    aiPrompts: [
      { label: 'Decode nutrition labels without hype', prompt: 'Explain how to evaluate packaged foods objectively using per-100g protein, fiber, added sugar and sodium values instead of front-of-pack marketing claims.' },
      { label: 'Top causes of FDA Class I food recalls', prompt: 'Summarize the most common triggers of US FDA Class I food recalls (open.fda.gov) and how households check lot codes safely.' },
      { label: 'Why restaurant prices outpace groceries', prompt: 'Explain the economic drivers behind the gap between US BLS Food at Home and Food Away from Home CPI indices.' },
    ],
  },

  careers: {
    workflows: [
      {
        name: 'Job Search & Offer Negotiation Audit',
        goal: 'Pair live remote vacancies with official BLS wage trends and total-comp modeling.',
        steps: [
          { title: 'Search live remote & global roles', detail: 'Browse active listings on Remotive and Arbeitnow.', tool: 'remote-jobs', values: { board: 'remotive', q: 'engineer' } },
          { title: 'Inspect BLS wage & JOLTS trends', detail: 'Check macro average hourly earnings and nonfarm job openings.', tool: 'labor-market', values: { series: 'CES0500000003', period: '5' } },
          { title: 'Compare employer ATS boards', detail: 'Check direct company vacancies and internships.', tool: 'jobs' },
        ],
      },
      {
        name: 'Career Switch & Skills Mapping',
        goal: 'Inspect structured occupational competencies and salary ranges.',
        steps: [
          { title: 'Explore occupation skills', detail: 'Review day-to-day tasks and entry routes on National Careers Service.', tool: 'role-skills', values: { profile: 'software-developer' } },
          { title: 'Inspect salary profiles', detail: 'Compare UK starter-to-experienced pay bands and typical hours.', tool: 'salary', values: { profile: 'software-developer' } },
        ],
      },
    ],
    glossary: [
      { term: 'JOLTS (Job Openings)', meaning: 'US Bureau of Labor Statistics Job Openings and Labor Turnover Survey measuring nationwide employer hiring demand.' },
      { term: 'Total Compensation (TC)', meaning: 'Annual sum of base salary, cash bonus and annualized vested equity (RSUs/options) before taxes.' },
      { term: 'Labor Force Participation (CIVPART)', meaning: 'Share of working-age population actively employed or seeking work; complements headline unemployment.' },
      { term: 'Effective Hourly Rate', meaning: 'Annual gross pay divided by actual hours worked per year — exposes hidden long-hour trade-offs.' },
      { term: 'Initial Jobless Claims (ICSA)', meaning: 'High-frequency weekly indicator of new US unemployment insurance filings signaling layoffs early.' },
    ],
    aiPrompts: [
      { label: 'How to benchmark an equity + base offer', prompt: 'Explain how candidates evaluate base salary, vesting cliffs, refreshers, taxes and effective hourly rate when comparing startup vs public-company offers.' },
      { label: 'Reading JOLTS and weekly claims for hiring timing', prompt: 'Explain how job seekers interpret US BLS JOLTS openings and Initial Jobless Claims (FRED) to gauge hiring leverage.' },
      { label: 'Proving real skills in an AI hiring market', prompt: 'Outline portfolio, open-source and structured interview strategies that help candidates demonstrate genuine engineering/analytical depth when employers filter AI-generated resumes.' },
    ],
  },

  government: {
    workflows: [
      {
        name: 'Follow the Public Money Audit',
        goal: 'Inspect US federal agency budgets, international World Bank projects and federal grants.',
        steps: [
          { title: 'Inspect US agency budgets', detail: 'Compare budget authority, obligations and outlays on USAspending.gov.', tool: 'federal-spending' },
          { title: 'Browse World Bank projects', detail: 'Review funded international infrastructure and governance loans.', tool: 'worldbank-projects', values: { q: 'infrastructure' } },
          { title: 'Check open Grants.gov awards', detail: 'Review active federal grant solicitations and deadlines.', tool: 'funding', values: { q: 'education' } },
        ],
      },
      {
        name: 'Civic Accountability & Open Data Lookup',
        goal: 'Combine parliamentary written answers, regulatory notices and downloadable public datasets.',
        steps: [
          { title: 'Search UK Parliamentary answers', detail: 'Read dated ministerial replies and department positions.', tool: 'written-answers', values: { q: 'transport' } },
          { title: 'Search open public datasets', detail: 'Find downloadable CSV/JSON datasets on data.gov.uk.', tool: 'open-datasets', values: { q: 'transport' } },
          { title: 'Track UN SDG benchmarks', detail: 'Connect domestic public spending to global SDG targets.', tool: 'un-sdgs' },
        ],
      },
    ],
    glossary: [
      { term: 'Budget Authority vs Outlays', meaning: 'Budget Authority is legal permission to commit funds; Obligations are signed contracts; Outlays are actual cash disbursed.' },
      { term: 'Open Government Licence (OGL)', meaning: 'Standard UK public-sector licence allowing free commercial and non-commercial reuse of official datasets with attribution.' },
      { term: 'Written Parliamentary Question', meaning: 'Formal mechanism for UK MPs and Peers to obtain published, dated factual answers from government departments.' },
      { term: 'CKAN Open Data Portal', meaning: 'Standardized metadata catalogue powering data.gov.uk with structured dataset publishers, licences and direct file URLs.' },
      { term: 'Fiscal Year (FY)', meaning: 'Government accounting calendar (US federal FY runs Oct 1–Sep 30; UK FY runs Apr 6–Apr 5).' },
    ],
    aiPrompts: [
      { label: 'Budget authority vs obligations vs outlays', prompt: 'Explain the federal budget lifecycle tracked on USAspending.gov (Budget Authority, Obligations and Outlays) with clear real-world agency examples.' },
      { label: 'How citizens verify public datasets', prompt: 'Provide a step-by-step civic journalism workflow using data.gov.uk, USAspending.gov and UK Parliament written answers.' },
      { label: 'Connecting public budgets to UN SDGs', prompt: 'Explain how governments and development banks (World Bank, UN Statistics) map infrastructure and social budgets to the 17 UN Sustainable Development Goals.' },
    ],
  },
};
