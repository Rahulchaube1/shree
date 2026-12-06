import { desks } from './desks';
export type Field = {
  key: string;
  label: string;
  initial: string;
  kind: 'text' | 'select' | 'date' | 'year' | 'airport' | 'country';
  options?: Record<string, string>;
  required?: boolean;
};
export type Mode = {
  id: string;
  label: string;
  source: string;
  fields: Field[];
  note: string;
  refresh: number;
};
export type Sector = {
  slug: string;
  name: string;
  group: string;
  icon: string;
  summary: string;
  modes: Mode[];
};
const field = (
  key: string,
  label: string,
  initial = '',
  required = false,
): Field => ({ key, label, initial, kind: 'text', required });
const q = (initial = '', label = 'Search') => field('q', label, initial);
const select = (
  key: string,
  label: string,
  options: Record<string, string>,
  initial = Object.keys(options)[0],
): Field => ({ key, label, initial, kind: 'select', options });
const country: Field = {
  key: 'country',
  label: 'Country or economy (ISO code)',
  initial: 'IN',
  kind: 'country',
  required: true,
};
const year: Field = {
  key: 'year',
  label: 'Model year',
  initial: '2024',
  kind: 'year',
  required: true,
};
const date = (key: string, label: string, initial = ''): Field => ({
  key,
  label,
  initial,
  kind: 'date',
});
const mode = (
  id: string,
  label: string,
  source: string,
  fields: Field[],
  note: string,
  refresh = 0,
): Mode => ({ id, label, source, fields, note, refresh });
const desk = (
  slug: string,
  name: string,
  group: string,
  icon: string,
  summary: string,
  modes: Mode[],
): Sector => ({
  slug,
  name,
  group,
  icon,
  summary,
  modes: [...modes, desks[slug].feature],
});
const research = (term: string) =>
  mode(
    'papers',
    'Research papers',
    'Crossref',
    [
      q(term, 'Title, author or subject'),
      select('sort', 'Order', {
        relevance: 'Relevance',
        published: 'Newest publication',
        cited: 'Most cited',
      }),
    ],
    'Publisher-deposited DOI records. Citation counts reflect Crossref’s index.',
  );
const wb = (id: string, label: string, metrics: Record<string, string>) =>
  mode(
    id,
    label,
    'World Bank',
    [country, select('indicator', 'Indicator', metrics)],
    'Annual observations retain the source’s units and reporting years.',
  );
const releases = (term: string) =>
  mode(
    'reporting',
    'Reporting',
    'Qknows Discover',
    [q(term, 'News search')],
    'Dated reporting with links to the publishers.',
    90,
  );
const gov = (id: string, label: string, term: string) =>
  mode(
    id,
    label,
    'GOV.UK',
    [q(term, 'Search public guidance')],
    'Official UK pages with the publication or revision date supplied by GOV.UK.',
  );
const league = select('league', 'Competition', {
  'soccer/eng.1': 'Premier League',
  'soccer/esp.1': 'La Liga',
  'soccer/uefa.champions': 'UEFA Champions League',
  'basketball/nba': 'NBA',
  'basketball/wnba': 'WNBA',
  'football/nfl': 'NFL',
  'hockey/nhl': 'NHL',
  'baseball/mlb': 'MLB',
});
const shop = select('shop', 'Retailer', {
  arduino: 'Arduino Store · US',
  pimoroni: 'Pimoroni · UK',
  allbirds: 'Allbirds · US',
});
const products = (id: string, label: string, hardware = false) =>
  mode(
    id,
    label,
    'Retailer catalogues',
    [
      hardware
        ? select('shop', 'Hardware store', {
            arduino: 'Arduino Store · US',
            pimoroni: 'Pimoroni · UK',
          })
        : shop,
      q('', hardware ? 'Board, sensor or accessory' : 'Product or brand'),
    ],
    'Published variant prices and availability from the selected shop. Each offer links to its product page.',
    300,
  );
const jobs = (id: string, label: string, int = false) =>
  mode(
    id,
    label,
    'Company careers boards',
    [
      select('board', 'Employer', {
        palantir: 'Palantir',
        zoox: 'Zoox',
        spotify: 'Spotify',
      }),
      q('', int ? 'Role or location' : 'Job title or location'),
    ],
    int
      ? 'Intern and placement roles from the employer’s public vacancies.'
      : 'Current postings with location, working arrangement and advertised pay when supplied.',
  );
const years = [
  year,
  field('make', 'Make', 'Tesla', true),
  q('Model 3', 'Model (optional)'),
];
const forecastFields = [
  field('place', 'City or town', 'Mumbai', true),
  field('region', 'Country code (optional)', ''),
];
const prices = (id: string, label: string, choices: Record<string, string>) =>
  mode(
    id,
    label,
    'Yahoo Finance',
    [
      select('symbol', 'Contract', choices),
      select(
        'range',
        'History',
        { '1M': '1 month', '3M': '3 months', '1Y': '1 year' },
        '3M',
      ),
    ],
    'Exchange-traded futures with the publication time and contract unit. Exchange delays can apply.',
    120,
  );
const fredPeriod = select(
  'period',
  'History',
  { '1': '1 year', '5': '5 years', '10': '10 years' },
  '5',
);
const arxivMode = (term: string, defaultCat = 'all') =>
  mode(
    'preprints',
    'arXiv preprints',
    'arXiv',
    [
      q(term, 'Topic, author or title'),
      select(
        'category',
        'Subject area',
        {
          all: 'All fields',
          'cs.AI': 'Computer Science · AI',
          'cs.LG': 'Machine Learning',
          'astro-ph': 'Astrophysics',
          'quant-ph': 'Quantum Physics',
          math: 'Mathematics',
          'q-bio': 'Quantitative Biology',
          'q-fin': 'Quantitative Finance',
          'stat.ML': 'Statistics · ML',
        },
        defaultCat,
      ),
      select('sort', 'Order', {
        recent: 'Newest submissions',
        relevance: 'Relevance',
      }),
    ],
    'Open-access scientific preprints with abstracts, categories, citation export and direct PDF links.',
    300,
  );
const deviceRecallsMode = (label = 'Medical device recalls') =>
  mode(
    'device-recalls',
    label,
    'US FDA',
    [
      select('risk', 'Classification', {
        all: 'All classes',
        'Class I': 'Class I',
        'Class II': 'Class II',
        'Class III': 'Class III',
      }),
      q('', 'Device, model or firm'),
    ],
    'FDA medical and health device enforcement reports with classification, firm, distribution and reason.',
    300,
  );
export const sectors: Sector[] = [
  desk(
    'health',
    'Health',
    'People & public life',
    'ShieldCheck',
    'Look up health conditions, medicine labels, adverse event signals, device recalls and registered medical studies.',
    [
      mode(
        'conditions',
        'Conditions',
        'MedlinePlus',
        [q('asthma', 'Condition or symptom')],
        'Health topics from the US National Library of Medicine.',
      ),
      mode(
        'medicines',
        'Medicine labels',
        'US FDA',
        [q('ibuprofen', 'Generic or brand name')],
        'US drug labels supplied by manufacturers to FDA. Open the full label for its complete contents.',
      ),
      mode(
        'adverse-events',
        'Adverse event signals',
        'US FDA FAERS',
        [q('ibuprofen', 'Generic or brand medicine')],
        'Most frequently reported MedDRA adverse reactions submitted to the FDA Adverse Event Reporting System.',
        300,
      ),
      deviceRecallsMode(),
      mode(
        'drug-shortages',
        'Drug shortages',
        'US FDA Drug Shortages',
        [
          select('status', 'Shortage status', {
            all: 'All notices',
            Current: 'Currently in shortage',
            Resolved: 'Resolved',
          }),
          q('', 'Medicine, company or therapeutic class'),
        ],
        'Live US FDA drug shortage notices with package NDC, manufacturer, availability and reason.',
        300,
      ),
      mode(
        'who-indicators',
        'WHO health indicators',
        'World Health Organization',
        [q('life expectancy', 'Global health indicator')],
        'Search official World Health Organization Global Health Observatory indicator definitions and datasets.',
        300,
      ),
      mode(
        'trials',
        'Medical studies',
        'ClinicalTrials.gov',
        [
          q('asthma', 'Condition or intervention'),
          select('status', 'Recruitment', {
            all: 'All statuses',
            RECRUITING: 'Recruiting',
            COMPLETED: 'Completed',
          }),
        ],
        'Registry records report study design, sponsor, status and update date.',
      ),
    ],
  ),
  desk(
    'technology',
    'Technology',
    'Science & technology',
    'BrainCog',
    'Explore AI models and datasets, actively exploited vulnerabilities, NIST CVEs, engineering pulse and hardware.',
    [
      mode(
        'models',
        'AI models',
        'Hugging Face',
        [q('whisper', 'Model or organisation')],
        'Public model cards with publisher tags and download counts.',
      ),
      mode(
        'ai-datasets',
        'AI datasets',
        'Hugging Face',
        [
          q('medical', 'Dataset or benchmark'),
          select('sort', 'Sort by', {
            downloads: 'Most downloaded',
            likes: 'Most liked',
            lastModified: 'Recently updated',
          }),
        ],
        'Public training and evaluation datasets with download counts, tasks, languages and licence tags.',
        300,
      ),
      mode(
        'known-exploits',
        'Known exploited CVEs',
        'US CISA KEV',
        [
          select('ransomware', 'Ransomware campaign', {
            all: 'All exploited CVEs',
            known: 'Known ransomware use',
          }),
          q('', 'Vendor, product or CVE ID'),
        ],
        'Authoritative CISA catalogue of vulnerabilities under active exploitation, with required actions and due dates.',
        300,
      ),
      mode(
        'nvd-cves',
        'CVE database (NIST NVD)',
        'US NIST NVD',
        [
          q('openssl', 'Software, vendor or keyword'),
          select('severity', 'CVSS v3 severity', {
            all: 'All severities',
            CRITICAL: 'Critical',
            HIGH: 'High',
            MEDIUM: 'Medium',
          }),
        ],
        'Search 430,000+ published vulnerabilities in the US National Vulnerability Database with CVSS scores.',
        300,
      ),
      mode(
        'tech-pulse',
        'Engineering pulse (HN)',
        'Hacker News',
        [q('', 'Filter top engineering discussions')],
        'Live top software engineering, AI and startup discussions from Hacker News with direct source links.',
        120,
      ),
      mode(
        'software',
        'Software',
        'npm',
        [q('typescript', 'Package or keyword')],
        'Current registry metadata and published package versions.',
      ),
      products('hardware', 'Hardware', true),
      releases('technology'),
    ],
  ),
  desk(
    'science',
    'Science',
    'Science & technology',
    'Atom',
    'Read scientific publications, arXiv preprints, seismic telemetry and volcano observatory alerts.',
    [
      mode(
        'quakes',
        'Earthquakes',
        'US Geological Survey',
        [
          select('period', 'Observation window', {
            day: 'Past day',
            week: 'Past week',
          }),
          select('mag', 'Minimum magnitude', { '2.5': '2.5', '4.5': '4.5' }),
        ],
        'USGS event times, magnitudes and depths. Preliminary measurements can be revised.',
        60,
      ),
      mode(
        'volcano-alerts',
        'Volcano alerts (USGS)',
        'US Geological Survey',
        [],
        'Elevated US volcano alert levels (Advisory, Watch, Warning) and aviation color codes.',
        180,
      ),
      arxivMode('quantum'),
      research('astronomy'),
      releases('scientific discovery'),
    ],
  ),
  desk(
    'education',
    'Education',
    'People & public life',
    'GraduationCap',
    'Find courses, universities, scholarship guidance, global education projects and spending indicators.',
    [
      mode(
        'courses',
        'Courses',
        'MIT Learn',
        [q('engineering', 'Subject or course title')],
        'Course information, delivery and cost classification from the MIT learning catalogue.',
      ),
      mode(
        'universities',
        'Universities',
        'Research Organization Registry',
        [q('Delhi', 'Institution or location')],
        'Education organisations with their ROR identifiers, locations and official websites.',
      ),
      wb('edu-spending', 'Education & R&D spending', {
        'SE.XPD.TOTL.GD.ZS': 'Government education spend · % of GDP',
        'SE.XPD.TOTL.GB.ZS': 'Education share of govt expenditure · %',
        'GB.XPD.RSDV.GD.ZS': 'Research & development spend · % of GDP',
        'SE.PRM.ENRL.TC.ZS': 'Primary pupil–teacher ratio',
      }),
      mode(
        'worldbank-projects',
        'Global education projects',
        'World Bank Projects',
        [q('education', 'Country or education topic')],
        'Funded World Bank international education and skills development projects with commitment totals.',
        300,
      ),
      gov('scholarships', 'Scholarships', 'scholarship'),
    ],
  ),
  desk(
    'legal',
    'Legal',
    'People & public life',
    'Landmark',
    'Read legal texts, executive orders, statutory instruments and court decisions with original citations.',
    [
      mode(
        'regulations',
        'Regulations',
        'US eCFR',
        [q('privacy', 'Regulatory text')],
        'Search the current US Code of Federal Regulations by section and subject.',
      ),
      mode(
        'executive-orders',
        'Executive orders',
        'US Federal Register',
        [
          select('kind', 'Presidential document', {
            executive_order: 'Executive orders',
            proclamation: 'Proclamations',
            determination: 'Presidential determinations',
          }),
          q('', 'Subject or agency'),
        ],
        'Published US presidential executive orders and proclamations with signing dates, citations and official PDFs.',
        300,
      ),
      mode(
        'uk-legislation',
        'UK acts & SIs',
        'legislation.gov.uk',
        [
          select('type', 'Legislation series', {
            uksi: 'UK Statutory Instruments',
            ukpga: 'UK Public General Acts',
          }),
          q('', 'Title or topic'),
        ],
        'Newly published UK Public General Acts and Statutory Instruments from The National Archives.',
        300,
      ),
      mode(
        'statutes',
        'Statutes',
        'Justice Laws Canada',
        [
          select(
            'letter',
            'Title begins with',
            Object.fromEntries(
              Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', (l) => [l, l]),
            ),
            'P',
          ),
          q('privacy', 'Filter act titles'),
        ],
        'Official consolidated federal acts of Canada, including the full text and PDF.',
      ),
      mode(
        'judgments',
        'Judgments',
        'Court archives',
        [
          select('jurisdiction', 'Court archive', {
            uk: 'UK · The National Archives',
            us: 'US · CourtListener',
            in: 'India · Supreme Court via Indian Kanoon',
          }),
          q('', 'Case name or keyword'),
        ],
        'Court decisions link to the corresponding archive and retain its citation or decision date.',
      ),
      mode(
        'rules',
        'Rules & notices',
        'US Federal Register',
        [q('', 'Agency or subject')],
        'US federal rules, proposed rules and notices by publication date.',
      ),
    ],
  ),
  desk(
    'business',
    'Business',
    'Markets & industry',
    'Portfolio',
    'Research registered entities, audited SEC XBRL financials, full-text EDGAR filings, startups and funding.',
    [
      mode(
        'company-financials',
        'Audited financials (XBRL)',
        'US SEC EDGAR XBRL',
        [
          field('ticker', 'US stock ticker', 'AAPL', true),
          select('metric', 'Financial line item', {
            revenue: 'Annual revenue',
            net_income: 'Annual net income',
            assets: 'Total assets',
            cash: 'Cash & cash equivalents',
            eps: 'Diluted EPS',
          }),
        ],
        'Chart multi-year audited annual 10-K / 20-F line items directly from US SEC EDGAR XBRL company facts for any public ticker.',
        300,
      ),
      mode(
        'sec-fulltext',
        'SEC full-text search',
        'US SEC EDGAR',
        [
          q('artificial intelligence', 'Exact phrase inside filings'),
          select('form', 'Filing form', {
            '10-K': '10-K annual reports',
            '10-Q': '10-Q quarterly reports',
            '8-K': '8-K current reports',
            'S-1': 'S-1 IPO registrations',
            all: 'All EDGAR forms',
          }),
        ],
        'Full-text search across every US SEC EDGAR corporate filing for risk factors, themes or disclosures.',
        300,
      ),
      mode(
        'entities',
        'Company register',
        'GLEIF',
        [q('Infosys', 'Legal entity name')],
        'Legal entity identifiers, registered addresses and registration status.',
      ),
      mode(
        'startups',
        'Startups',
        'YC OSS · Y Combinator profiles',
        [
          select('batch', 'YC cohort', {
            'fall-2026': 'Fall 2026',
            'spring-2025': 'Spring 2025',
            'winter-2025': 'Winter 2025',
            'summer-2024': 'Summer 2024',
            'winter-2024': 'Winter 2024',
            'summer-2023': 'Summer 2023',
          }),
          q('', 'Company, sector or location'),
        ],
        'Cohort directory linked to Y Combinator’s company profiles.',
      ),
      mode(
        'funding',
        'Funding opportunities',
        'Grants.gov',
        [q('energy', 'Funding topic')],
        'Open US federal opportunities, including funding instrument and deadline when published.',
      ),
      releases('startup funding'),
    ],
  ),
  desk(
    'economics',
    'Economics',
    'Markets & industry',
    'Economy',
    'Compare IMF outlooks, central bank rates, yield curves, currency history and macro indicators.',
    [
      wb('macro', 'Economic indicators', {
        'NY.GDP.MKTP.CD': 'GDP · current US dollars',
        'NY.GDP.MKTP.KD.ZG': 'Real GDP growth · %',
        'FP.CPI.TOTL.ZG': 'Consumer inflation · %',
        'SL.UEM.TOTL.ZS': 'Unemployment · %',
        'NY.GDP.PCAP.CD': 'GDP per person · current US dollars',
      }),
      mode(
        'imf-outlook',
        'IMF economic outlook',
        'IMF World Economic Outlook',
        [
          select('country3', 'Economy', {
            USA: 'United States',
            IND: 'India',
            CHN: 'China',
            GBR: 'United Kingdom',
            DEU: 'Germany',
            JPN: 'Japan',
            BRA: 'Brazil',
            FRA: 'France',
            CAN: 'Canada',
            AUS: 'Australia',
          }),
          select('indicator', 'WEO forecast metric', {
            NGDP_RPCH: 'Real GDP growth (%)',
            PCPIPCH: 'Consumer inflation (%)',
            GGXWDG_NGDP: 'General govt gross debt (% GDP)',
            LUR: 'Unemployment rate (%)',
          }),
        ],
        'Official IMF World Economic Outlook historical series and forward multi-year country forecasts.',
        300,
      ),
      mode(
        'macro-benchmarks',
        'Policy rates & yield curve',
        'Federal Reserve / BLS via FRED',
        [
          select('series', 'Macro benchmark', {
            FEDFUNDS: 'Federal Funds Effective Rate (%)',
            DGS10: '10-Year US Treasury Yield (%)',
            T10Y2Y: '10Y–2Y Treasury Yield Spread',
            CPIAUCSL: 'US Consumer Price Index (CPI)',
            PCEPI: 'PCE Inflation Price Index',
            UNRATE: 'US Unemployment Rate (%)',
          }),
          fredPeriod,
        ],
        'Track policy interest rates, bond yield spreads, inflation indices and unemployment over 1 to 10 years.',
        300,
      ),
      mode(
        'fx-history',
        'Currency history',
        'Frankfurter · ECB',
        [
          select('base', 'Base currency', {
            USD: 'US dollar (USD)',
            EUR: 'Euro (EUR)',
            GBP: 'British pound (GBP)',
            INR: 'Indian rupee (INR)',
            JPY: 'Japanese yen (JPY)',
          }),
          select(
            'target',
            'Quote currency',
            {
              INR: 'Indian rupee (INR)',
              EUR: 'Euro (EUR)',
              GBP: 'British pound (GBP)',
              JPY: 'Japanese yen (JPY)',
              USD: 'US dollar (USD)',
              CHF: 'Swiss franc (CHF)',
              CAD: 'Canadian dollar (CAD)',
              AUD: 'Australian dollar (AUD)',
            },
            'EUR',
          ),
          select(
            'days',
            'History window',
            { '30': '30 days', '90': '90 days', '365': '1 year' },
            '90',
          ),
        ],
        'Historical daily European Central Bank reference exchange rates with interactive trend chart.',
        300,
      ),
      mode(
        'treasury-rates',
        'US Treasury rates',
        'US Treasury Fiscal Data',
        [
          select('security', 'Security type', {
            'Treasury Bills': 'Treasury Bills',
            'Treasury Notes': 'Treasury Notes',
            'Treasury Bonds': 'Treasury Bonds',
            'Treasury Inflation-Protected Securities (TIPS)': 'TIPS',
            all: 'All securities',
          }),
        ],
        'Monthly average interest rates on US Treasury marketable and non-marketable securities.',
        300,
      ),
      mode(
        'rates',
        'Exchange rates',
        'Frankfurter · central bank reference rates',
        [
          select('base', 'Base currency', {
            USD: 'US dollar',
            EUR: 'Euro',
            GBP: 'Sterling',
            INR: 'Indian rupee',
            JPY: 'Japanese yen',
            BRL: 'Brazilian real',
          }),
        ],
        'Daily reference rates, quoted as units per one base currency.',
      ),
      releases('global economy'),
    ],
  ),
  desk(
    'news',
    'News',
    'People & public life',
    'News',
    'Track current headlines, international wires, global disaster alerts and original fact-check investigations.',
    [
      mode(
        'headlines',
        'Headlines',
        'Qknows Discover',
        [
          select('edition', 'Edition', {
            IN: 'India · English',
            HI: 'India · हिन्दी',
            US: 'United States',
            GB: 'United Kingdom',
            AU: 'Australia',
            CA: 'Canada',
            SG: 'Singapore',
            ZA: 'South Africa',
            FR: 'France',
            DE: 'Germany',
            BR: 'Brazil',
            JP: 'Japan',
            KE: 'Kenya',
            PK: 'Pakistan',
          }),
          q('', 'Search this edition'),
        ],
        'Source-dated headlines and additional reporting from the same coverage group.',
        90,
      ),
      mode(
        'global-wires',
        'Global news wires',
        'NPR · Al Jazeera · Deutsche Welle',
        [
          select('publisher', 'Newsroom wire', {
            npr: 'NPR News',
            aljazeera: 'Al Jazeera',
            dw: 'Deutsche Welle',
          }),
          q('', 'Filter dispatches'),
        ],
        'Live international newsroom dispatches directly from each broadcaster’s published RSS feed.',
        90,
      ),
      mode(
        'disaster-alerts',
        'Global disaster alerts',
        'GDACS · UN/EC',
        [
          select('level', 'Alert level', {
            all: 'All alert levels',
            red: 'Red alerts',
            orange: 'Orange alerts',
            green: 'Green alerts',
          }),
          q('', 'Country or hazard'),
        ],
        'Real-time UN and European Commission Global Disaster Alert and Coordination System bulletins.',
        120,
      ),
      mode(
        'checks',
        'Fact checks',
        'Qknows Discover',
        [],
        'Investigations from Alt News, Full Fact and FactCheck.org. Read the original evidence.',
        90,
      ),
      mode(
        'broadcasts',
        'Broadcasts',
        'Official news channels',
        [],
        'Broadcaster schedules and recent video reports. Discover Watch includes the embedded players.',
        60,
      ),
    ],
  ),
  desk(
    'travel',
    'Travel',
    'Places & daily life',
    'Globe',
    'Compare fares, follow departures, check public holidays and find your way around a destination.',
    [
      mode(
        'destinations',
        'Destinations',
        'Wikivoyage',
        [q('Jaipur', 'Destination')],
        'Community travel guides linked to their original Wikivoyage pages.',
      ),
      mode(
        'trip-essentials',
        'Trip essentials',
        'GeoNames · MET Norway · Frankfurter · OurAirports',
        [
          field('place', 'Destination city', 'Tokyo', true),
          field('region', 'Country code (optional)', ''),
          select('base', 'Home currency', {
            USD: 'US dollar',
            INR: 'Indian rupee',
            EUR: 'Euro',
            GBP: 'British pound',
            JPY: 'Japanese yen',
            CAD: 'Canadian dollar',
            AUD: 'Australian dollar',
            CHF: 'Swiss franc',
            BRL: 'Brazilian real',
            CNY: 'Chinese yuan',
            SGD: 'Singapore dollar',
            ZAR: 'South African rand',
          }),
        ],
        'Check arrival airports, local time, languages, money and the next three days of weather.',
        300,
      ),
      mode(
        'public-holidays',
        'Public holidays',
        'Nager.Date',
        [
          {
            key: 'country',
            label: 'Destination country (ISO code)',
            initial: 'US',
            kind: 'country',
            required: true,
          },
          {
            key: 'year',
            label: 'Calendar year',
            initial: '2026',
            kind: 'year',
            required: true,
          },
        ],
        'Check official national and regional public holidays before booking flights, banks or local travel.',
      ),
      mode(
        'explore',
        'Explore flights',
        'FlightsFrom · Skyscanner · Ryanair',
        [
          {
            key: 'from',
            label: 'Origin airport',
            kind: 'airport',
            initial: 'DEL',
            required: true,
          },
        ],
        'Explore destinations and compare dates and prices on the map.',
        180,
      ),
      mode(
        'flights',
        'Flights',
        'Airline and booking-site fares · Airportia',
        [
          {
            key: 'from',
            label: 'From airport (IATA)',
            initial: 'DEL',
            kind: 'airport',
            required: true,
          },
          {
            key: 'to',
            label: 'To airport (IATA)',
            initial: 'BOM',
            kind: 'airport',
            required: true,
          },
          date('depart', 'Departure', '@tomorrow'),
          date('return', 'Return (optional)'),
          select(
            'adults',
            'Adults',
            Object.fromEntries(
              Array.from({ length: 9 }, (_, i) => [
                String(i + 1),
                String(i + 1),
              ]),
            ),
          ),
          field('ages', 'Children’s ages (optional, comma-separated)'),
          select('cabin', 'Cabin', {
            economy: 'Economy',
            premiumeconomy: 'Premium economy',
            business: 'Business',
            first: 'First',
          }),
        ],
        'Find offers for exact dates, then compare prices, booking sites, stops and departure times.',
        120,
      ),
      mode(
        'fare-calendar',
        'Fare calendar',
        'Airline and booking-site calendars',
        [
          {
            key: 'from',
            label: 'From airport',
            initial: 'STN',
            kind: 'airport',
            required: true,
          },
          {
            key: 'to',
            label: 'To airport',
            initial: 'DUB',
            kind: 'airport',
            required: true,
          },
          date('depart', 'Month containing', '@tomorrow'),
          select('currency', 'Published currency', {
            auto: 'Route default',
            USD: 'US dollars (USD)',
            GBP: 'Pounds (GBP)',
            INR: 'Indian rupees (INR)',
            EUR: 'Euros (EUR)',
          }),
        ],
        'Explore published one-way fares by day. Open a date to compare the available prices for that trip.',
        300,
      ),
      mode(
        'ground-tickets',
        'Train & bus tickets',
        'RegioJet · redBus · FlixBus',
        [
          select('network', 'Provider', {
            regio: 'RegioJet · seats and fares',
            india: 'India · redBus operators',
            flix: 'FlixBus · routes and stops',
          }),
          field('from', 'From city', 'Prague', true),
          field('to', 'To city', 'Brno', true),
          date('depart', 'Departure', '@tomorrow'),
          select('vehicle', 'Transport', {
            all: 'Train and coach',
            rail: 'Train',
            bus: 'Coach',
          }),
        ],
        'Compare bookable RegioJet fares, or explore published coach routes, prices and stops from redBus and FlixBus.',
        60,
      ),
      mode(
        'rail-journeys',
        'Rail connections',
        'Swiss public transport · Fintraffic · Indian rail timetables',
        [
          select('network', 'Network', {
            ch: 'Switzerland',
            fi: 'Finland',
            india: 'India',
          }),
          field('from', 'From station', 'Zürich HB', true),
          field('to', 'To station', 'Bern', true),
          date('depart', 'Departure', '@tomorrow'),
        ],
        'Look up passenger connections, platforms, transfers and any reported delays. Times use the station’s local zone.',
        60,
      ),
      mode(
        'flight-status',
        'Track a flight',
        'Cirium · FlightStats',
        [
          field('flight', 'Airline and flight number', '6E 5218', true),
          date('day', 'Local departure date', '@today'),
        ],
        'Check a commercial flight’s scheduled and reported times, terminals, gates and arrival status.',
        60,
      ),
      mode(
        'station-board',
        'Train & bus tracker',
        'Amtraker · TfL · MTR · RailYatri · ixigo',
        [
          select('network', 'Board', {
            amtrak: 'Amtrak · train number',
            india: 'India · train number',
            london: 'London bus · route number',
            hk: 'Hong Kong MTR · station',
          }),
          field('service', 'Train, route or MTR station', '', false),
        ],
        'Follow reported passenger stops and arrivals. For India, compare the service report with its published timetable and official NTES status.',
        30,
      ),
      mode(
        'place-map',
        'Destination map',
        'OpenStreetMap · Open-Meteo',
        [
          field('place', 'City or destination', 'Jaipur', true),
          select('category', 'Show', {
            sights: 'Sights',
            stations: 'Stations',
            airports: 'Airports',
            hotels: 'Hotels',
            museums: 'Museums',
          }),
        ],
        'Find mapped places near a city, open directions and see local road traffic where the map provider has coverage.',
      ),
      mode(
        'road-traffic',
        'Road traffic',
        'TfL · Transport for NSW · New York City DOT',
        [
          select('area', 'Traffic network', {
            london: 'London · incidents',
            nsw: 'New South Wales · incidents',
            nyc: 'New York City · road speeds',
          }),
        ],
        'Inspect public road disruptions or reported area speeds on a map. Each record carries its agency’s reporting time.',
        60,
      ),
      mode(
        'travel-stories',
        'News & travel posts',
        'Euronews Travel · travel publishers · FCDO',
        [
          select('edition', 'Edition', {
            all: 'All publishers',
            news: 'Travel news',
            guides: 'Traveller guides',
            advice: 'Advisory updates',
          }),
          q('', 'Filter headlines'),
        ],
        'Read dated reporting, independent travel writing and official advisory updates. Open a story to join its discussion.',
        300,
      ),
      mode(
        'airport-board',
        'Airport boards',
        'Cirium · FlightStats',
        [
          {
            key: 'airport',
            label: 'Airport',
            kind: 'airport',
            initial: 'DEL',
            required: true,
          },
          select('direction', 'Board', {
            departures: 'Departures',
            arrivals: 'Arrivals',
          }),
          date('day', 'Airport local date', '@today'),
        ],
        'Find scheduled flights at an airport worldwide, see the airline and open an individual status report.',
        60,
      ),
      mode(
        'airtraffic',
        'Air traffic',
        'OpenSky Network',
        [
          select('airspace', 'Airspace', {
            london: 'London',
            paris: 'Paris',
            newyork: 'New York',
            delhi: 'Delhi NCR',
            sydney: 'Sydney',
          }),
        ],
        'Aircraft observed by OpenSky receivers. Coverage varies by area.',
        30,
      ),
      mode(
        'hotels',
        'Hotels',
        'OpenStreetMap · Photon',
        [
          field('place', 'City or destination', 'Paris', true),
          select('stay', 'Accommodation', {
            hotel: 'Hotels',
            apartment: 'Vacation apartments',
            guest_house: 'Guesthouses',
            hostel: 'Hostels',
            chalet: 'Chalets',
          }),
          date('arrival', 'Check-in', '@tomorrow'),
          date('leave', 'Check-out', '@aftertomorrow'),
        ],
        'Mapped hotels and booking searches for your dates. A map listing does not establish vacancy.',
      ),
    ],
  ),
  desk(
    'shopping',
    'Shopping',
    'Places & daily life',
    'Compare',
    'Search retailer catalogues, track consumer price trends, inspect recalls and compare published offers.',
    [
      products('offers', 'Product offers'),
      mode(
        'consumer-prices',
        'Consumer price trends',
        'US BLS via FRED',
        [
          select('series', 'Spending category', {
            CUSR0000SAF11: 'Groceries (food at home)',
            CUSR0000SEFV: 'Dining out (food away from home)',
            CUSR0000SAA: 'Apparel & clothing',
            CUSR0000SEEE01: 'Computers & smart home devices',
            CUSR0000SETA02: 'Used cars & trucks',
            CUSR0000SETB01: 'Motor fuel & gasoline',
          }),
          fredPeriod,
        ],
        'Track official Bureau of Labor Statistics CPI category indices over 1 to 10 years.',
        300,
      ),
      deviceRecallsMode('Health & personal device recalls'),
      mode(
        'books',
        'Books',
        'Open Library',
        [q('design', 'Title, author or ISBN')],
        'Editions, authors and catalogue identifiers for comparing titles before purchase.',
      ),
    ],
  ),
  desk(
    'sports',
    'Sports',
    'Culture & leisure',
    'Gauge',
    'Follow live scoreboards, Formula 1 championships, team statistics and standings by competition.',
    [
      mode(
        'scores',
        'Scoreboard',
        'ESPN',
        [league, date('day', 'Match date'), q('', 'Team (optional)')],
        'Schedules, in-play status and final scores as reported by ESPN.',
        30,
      ),
      mode(
        'cricket',
        'Cricket scores',
        'ESPNcricinfo',
        [q('', 'Team or match')],
        'The publisher’s cricket scoreboard includes international and domestic fixtures. Match pages carry the innings and ball-by-ball detail.',
        120,
      ),
      mode(
        'standings',
        'Standings & statistics',
        'ESPN',
        [league, q('', 'Filter teams')],
        'Competition standings with the ranking, record and statistics supplied for each team.',
        120,
      ),
      mode(
        'formula1',
        'Formula 1',
        'Jolpica F1',
        [
          select('board', 'Championship view', {
            drivers: 'Driver standings',
            constructors: 'Constructor standings',
            races: 'Season race calendar',
          }),
        ],
        'Current Formula 1 World Championship standings, wins, points and Grand Prix circuit calendar.',
        300,
      ),
    ],
  ),
  desk(
    'real-estate',
    'Real Estate',
    'Markets & industry',
    'Landmark',
    'Look up recorded property sales, follow house price indices, housing supply, rents and mortgage benchmarks.',
    [
      mode(
        'sales',
        'Property sales',
        'NYC Department of Finance',
        [
          select('borough', 'New York borough', {
            '': 'All boroughs',
            '1': 'Manhattan',
            '2': 'Bronx',
            '3': 'Brooklyn',
            '4': 'Queens',
            '5': 'Staten Island',
          }),
          q('', 'Neighbourhood, address or ZIP'),
        ],
        'Recorded NYC property transfers. Sale date and consideration come from the city’s rolling sales dataset.',
      ),
      mode(
        'houseprices',
        'House price index',
        'FRED',
        [
          select('index', 'Index', {
            CSUSHPINSA: 'US national · Case-Shiller',
            SPCS20RSA: '20 US cities · Case-Shiller',
            USSTHPI: 'US national · FHFA',
            QINN628BIS: 'India · BIS',
            QGBN628BIS: 'United Kingdom · BIS',
            QCAN628BIS: 'Canada · BIS',
            QFRN628BIS: 'France · BIS',
          }),
        ],
        'Published index levels across time; each series links to its frequency and methodology.',
      ),
      mode(
        'housing-supply',
        'Housing supply & rent',
        'US Census / BLS via FRED',
        [
          select('series', 'Market metric', {
            MSPUS: 'Median sales price of US homes (USD)',
            HOUST: 'New housing starts (thousands SAAR)',
            MSACSR: 'Monthly supply of new houses',
            ACTLISCOUUS: 'Active residential listings',
            CUSR0000SEHA: 'Rent of primary residence CPI',
          }),
          fredPeriod,
        ],
        'Compare US housing supply, construction starts, active inventory, median sales prices and rent inflation.',
        300,
      ),
      wb('housing', 'Urban housing context', {
        'SP.URB.TOTL.IN.ZS': 'Urban population · % of population',
        'EN.POP.SLUM.UR.ZS': 'Urban population living in slums · %',
      }),
    ],
  ),
  desk(
    'weather',
    'Weather',
    'Earth & resources',
    'CloudSun',
    'Explore local forecasts, severe alerts, 7-day UV & rain extremes, marine swell and satellite imagery.',
    [
      mode(
        'forecast',
        'Forecast',
        'MET Norway',
        [
          ...forecastFields,
          select('unit', 'Units', { metric: 'Metric', imperial: 'Imperial' }),
        ],
        'Locationforecast model times are UTC; the latest model issue and selected location appear with the forecast.',
        600,
      ),
      mode(
        'weather-alerts',
        'Severe alerts (US)',
        'US National Weather Service',
        [
          select('severity', 'Severity', {
            'Extreme,Severe': 'Extreme & Severe',
            all: 'All active alerts',
            Extreme: 'Extreme only',
            Severe: 'Severe only',
            Moderate: 'Moderate',
          }),
          field('area', 'US state code (optional, e.g. CA)', ''),
        ],
        'Live active warnings and watches issued by US National Weather Service forecast offices.',
        120,
      ),
      mode(
        'uv-extremes',
        '7-day UV & extremes',
        'Open-Meteo',
        [
          ...forecastFields,
          select('measure', 'Chart measure', {
            uv_index_max: 'Peak UV index',
            precipitation_sum: 'Daily precipitation (mm)',
            wind_speed_10m_max: 'Max wind speed (km/h)',
            temperature_2m_max: 'Daily high temperature (°C)',
          }),
        ],
        'Seven-day modelled UV index, rainfall totals, peak wind gusts and daily temperature range.',
        300,
      ),
      mode(
        'marine-forecast',
        'Marine & waves',
        'Open-Meteo Marine',
        [
          field('place', 'Coastal city or port', 'Mumbai', true),
          field('region', 'Country code (optional)', 'IN'),
        ],
        'Hourly significant wave height, swell height and wave period forecast for coastal waters.',
        300,
      ),
      mode(
        'river-discharge',
        'River & flood flow (GloFAS)',
        'GloFAS via Open-Meteo',
        [
          field('place', 'City or river basin', 'New Delhi', true),
          field('region', 'Country code (optional)', 'IN'),
        ],
        'Fourteen-day global river discharge forecast (m³/s) compared with historical ensemble mean.',
        300,
      ),
      mode(
        'satellite',
        'Satellite',
        'NASA Worldview · GIBS',
        [...forecastFields, date('day', 'Imagery date', '@yesterday')],
        'Terra MODIS corrected reflectance for the selected UTC date. Orbit gaps and cloud cover are visible in the imagery.',
      ),
      mode(
        'climate',
        'Climate record',
        'NOAA Global Monitoring Laboratory',
        [],
        'Monthly mean atmospheric CO₂ at Mauna Loa, in parts per million.',
      ),
    ],
  ),
  desk(
    'environment',
    'Environment',
    'Earth & resources',
    'Droplets',
    'Explore biodiversity records, river flood flow, flood warnings, UN SDGs, hazard alerts and atmospheric CO₂.',
    [
      mode(
        'species',
        'Biodiversity',
        'GBIF',
        [q('orchid', 'Species or common name')],
        'GBIF taxonomic records with accepted names, rank and classification.',
      ),
      mode(
        'river-discharge',
        'Global river flow (GloFAS)',
        'GloFAS via Open-Meteo',
        [
          field('place', 'Watershed or city', 'Patna', true),
          field('region', 'Country code (optional)', 'IN'),
        ],
        'Fourteen-day global river discharge (m³/s) compared against ensemble mean for flood & drought monitoring.',
        300,
      ),
      mode(
        'flood-warnings',
        'Flood warnings (UK)',
        'UK Environment Agency',
        [
          select('severity', 'Minimum severity', {
            all: 'All active warnings & alerts',
            '2': 'Flood warnings & severe',
            '1': 'Severe flood warnings only',
          }),
          q('', 'River, county or area'),
        ],
        'Live flood warnings, severe flood warnings and flood alerts published by the UK Environment Agency.',
        120,
      ),
      mode(
        'disaster-alerts',
        'Global hazard alerts',
        'GDACS · UN/EC',
        [
          select('level', 'Alert level', {
            all: 'All alert levels',
            red: 'Red alerts',
            orange: 'Orange alerts',
            green: 'Green alerts',
          }),
          q('', 'Country or hazard'),
        ],
        'Global Disaster Alert and Coordination System bulletins for cyclones, floods, earthquakes, volcanoes and droughts.',
        120,
      ),
      mode(
        'un-sdgs',
        'UN sustainability goals',
        'United Nations Statistics',
        [q('', 'Filter goals or sustainability topics')],
        'Official United Nations Sustainable Development Goals (SDG 1–17) framework and targets.',
      ),
      mode(
        'climate',
        'Atmospheric CO₂',
        'NOAA Global Monitoring Laboratory',
        [],
        'Mauna Loa monthly mean CO₂ observations, in parts per million.',
      ),
      wb('forests', 'Land indicators', {
        'AG.LND.FRST.ZS': 'Forest area · % of land area',
        'AG.LND.ARBL.ZS': 'Arable land · % of land area',
        'ER.LND.PTLD.ZS': 'Terrestrial protected areas · % of land',
      }),
    ],
  ),
  desk(
    'agriculture',
    'Agriculture',
    'Earth & resources',
    'Resources',
    'Research crops, soil moisture & evapotranspiration forecasts, production indicators and global commodity benchmarks.',
    [
      mode(
        'agro-weather',
        'Soil & evapotranspiration',
        'Open-Meteo Agro',
        [
          field('place', 'Farming region or city', 'Ludhiana', true),
          field('region', 'Country code (optional)', 'IN'),
          select('measure', 'Chart measure', {
            et0_fao_evapotranspiration: 'FAO Evapotranspiration ET₀ (mm)',
            precipitation_sum: 'Daily rainfall (mm)',
            shortwave_radiation_sum: 'Solar radiation (MJ/m²)',
            temperature_2m_max: 'Daily max temp (°C)',
          }),
        ],
        'Seven-day agronomy forecast with FAO reference evapotranspiration, surface soil moisture, soil temperature and rainfall.',
        300,
      ),
      mode(
        'crops',
        'Crops & farming',
        'FAO AGROVOC',
        [q('wheat', 'Crop or farming term')],
        'FAO agricultural vocabulary, with definitions and related concepts on its original record.',
      ),
      wb('yields', 'Crop indicators', {
        'AG.YLD.CREL.KG': 'Cereal yield · kg per hectare',
        'AG.PRD.CREL.MT': 'Cereal production · tonnes',
        'AG.LND.AGRI.ZS': 'Agricultural land · % of land area',
      }),
      prices('agprices', 'Commodity prices', {
        'ZW=F': 'Wheat · CBOT',
        'ZC=F': 'Corn · CBOT',
        'ZS=F': 'Soybeans · CBOT',
        'KC=F': 'Coffee · ICE',
      }),
      research('crop cultivation'),
    ],
  ),
  desk(
    'energy',
    'Energy',
    'Earth & resources',
    'Plug2',
    'Inspect electricity prices, grid carbon intensity, European renewable generation mix and energy markets.',
    [
      mode(
        'power',
        'Electricity prices',
        'Fraunhofer ISE · Energy-Charts',
        [
          select('zone', 'Bidding zone', {
            'DE-LU': 'Germany & Luxembourg',
            FR: 'France',
            AT: 'Austria',
            BE: 'Belgium',
            NL: 'Netherlands',
            CH: 'Switzerland',
          }),
        ],
        'Day-ahead wholesale prices by delivery interval in the selected market.',
      ),
      mode(
        'carbon-intensity',
        'Grid carbon intensity',
        'NESO Carbon Intensity API',
        [],
        'Half-hourly Great Britain electricity grid carbon intensity in gCO₂/kWh with actual and forecast intervals.',
        300,
      ),
      mode(
        'eu-power-mix',
        'European power mix',
        'Fraunhofer ISE · Energy-Charts',
        [
          select('country', 'Grid market', {
            de: 'Germany',
            fr: 'France',
            ch: 'Switzerland',
            nl: 'Netherlands',
            at: 'Austria',
            be: 'Belgium',
          }),
        ],
        'Live net public electricity generation by technology and renewable share of load.',
        300,
      ),
      mode(
        'generation',
        'Generation mix (GB)',
        'National Energy System Operator',
        [],
        'Great Britain’s electricity generation mix for the provider’s published half-hour interval.',
        300,
      ),
      prices('oil', 'Oil & gas', {
        'CL=F': 'WTI crude · NYMEX',
        'BZ=F': 'Brent crude · NYMEX',
        'NG=F': 'Natural gas · NYMEX',
      }),
      wb('renewables', 'Renewables', {
        'EG.ELC.RNEW.ZS': 'Renewable electricity output · %',
        'EG.FEC.RNEW.ZS': 'Renewable energy consumption · %',
      }),
    ],
  ),
  desk(
    'automotive',
    'Automotive',
    'Markets & industry',
    'Gauge',
    'Decode VINs, inspect 5-star crash ratings, compare EV efficiency, recalls and owner complaints.',
    [
      mode(
        'safety-ratings',
        '5-Star crash ratings',
        'US NHTSA NCAP',
        [
          year,
          field('make', 'Make', 'Tesla', true),
          field('model', 'Model', 'Model 3', true),
        ],
        'Official US NHTSA New Car Assessment Program overall, frontal, side and rollover crash test ratings.',
        300,
      ),
      mode(
        'vin-decoder',
        'VIN decoder',
        'US NHTSA vPIC',
        [field('vin', '17-character VIN', '5YJ3E1EA1PF000001', true)],
        'Decode a 17-character Vehicle Identification Number into plant, body, powertrain, electrification and safety specs.',
      ),
      mode(
        'efficiency',
        'Vehicle & EV specs',
        'US Department of Energy',
        years,
        'US model-year configurations. Electric vehicles show EPA-rated MPGe or range when supplied.',
      ),
      mode(
        'modelslist',
        'Model directory',
        'NHTSA',
        [year, field('make', 'Make', 'Tesla', true)],
        'US manufacturer and model records for the selected year.',
      ),
      mode(
        'recalls',
        'Safety recalls',
        'NHTSA',
        [
          year,
          field('make', 'Make', 'Tesla', true),
          field('model', 'Model', 'Model 3', true),
        ],
        'US recall campaigns by make, model and year, including component and remedy.',
      ),
    ],
  ),
  desk(
    'space',
    'Space',
    'Science & technology',
    'Atom',
    'Track solar storms and Kp indices, upcoming launches, spaceflight events, orbital records and exoplanets.',
    [
      mode(
        'space-weather',
        'Space weather & Kp',
        'NOAA SWPC',
        [],
        'Live 3-hour Planetary Kp geomagnetic index chart and active NOAA solar flare and storm alerts.',
        180,
      ),
      mode(
        'space-events',
        'Spaceflight events',
        'The Space Devs · Launch Library',
        [q('', 'Mission, station or agency')],
        'Upcoming spacewalks, dockings, undockings, landings and mission broadcasts.',
        300,
      ),
      mode(
        'missions',
        'NASA imagery',
        'NASA Image and Video Library',
        [q('Artemis', 'Mission, object or subject')],
        'NASA archival imagery with its original caption, image date and credit.',
      ),
      mode(
        'launches',
        'Launch calendar',
        'The Space Devs · Launch Library',
        [q('', 'Mission or launch provider')],
        'Upcoming launch windows and agency status. Schedules can move.',
        300,
      ),
      mode(
        'satellites',
        'Satellites',
        'CelesTrak',
        [
          select('group', 'Satellite group', {
            stations: 'Space stations',
            weather: 'Weather satellites',
          }),
          q('', 'Object name or catalogue number'),
        ],
        'Published civilian orbit elements with their individual reference epochs.',
      ),
    ],
  ),
  desk(
    'developer',
    'Developer',
    'Science & technology',
    'Code2',
    'Audit package vulnerabilities (OSV), explore GitHub repositories, npm/PyPI/Rust registries and MDN docs.',
    [
      mode(
        'vuln-scanner',
        'Vulnerability audit (OSV)',
        'OSV.dev · OpenSSF',
        [
          select('ecosystem', 'Ecosystem', {
            npm: 'npm (JavaScript)',
            PyPI: 'PyPI (Python)',
            Go: 'Go modules',
            'crates.io': 'crates.io (Rust)',
            Maven: 'Maven (Java)',
            NuGet: 'NuGet (.NET)',
            RubyGems: 'RubyGems',
            Packagist: 'Packagist (PHP)',
          }),
          field('pkg', 'Package name', 'lodash', true),
        ],
        'Query the OpenSSF OSV database for published CVEs, GHSAs, severity scores and patched versions.',
        300,
      ),
      mode(
        'repos',
        'Repositories',
        'GitHub',
        [
          q('react', 'Repository or keyword'),
          select('order', 'Sort by', {
            stars: 'Stars',
            updated: 'Last updated',
          }),
        ],
        'Public repositories with language, licence, activity and source code.',
      ),
      mode(
        'rust-crates',
        'Rust crates',
        'crates.io',
        [
          q('tokio', 'Crate or keyword'),
          select('sort', 'Sort by', {
            downloads: 'All-time downloads',
            'recent-downloads': 'Recent downloads',
            'recent-updates': 'Recently updated',
          }),
        ],
        'Official Rust package registry metadata with versions, downloads, docs.rs and repository links.',
        300,
      ),
      mode(
        'npm-trends',
        'npm download trends',
        'npm Registry',
        [field('pkg', 'npm package name', 'react', true)],
        'Daily 30-day npm registry download velocity chart to evaluate real package adoption.',
        300,
      ),
      mode(
        'docs',
        'API documentation',
        'MDN Web Docs',
        [q('fetch', 'Web API or feature')],
        'Documentation from MDN’s own search index.',
      ),
      mode(
        'software',
        'Packages',
        'npm',
        [q('typescript', 'Package or keyword')],
        'Current package versions, registry links and maintainers.',
      ),
    ],
  ),
  desk(
    'academic',
    'Academic',
    'Science & technology',
    'BookOpenCheck',
    'Find peer-reviewed publications, arXiv preprints, journals, retractions and export RIS/BibTeX citations.',
    [
      research('renewable energy'),
      arxivMode('large language model', 'cs.AI'),
      mode(
        'journals',
        'Journals',
        'Crossref',
        [q('physics', 'Journal title or ISSN')],
        'Registered journals with ISSNs, publisher and indexed work counts.',
      ),
      mode(
        'biomed',
        'Life-science literature',
        'PubMed · Europe PMC',
        [q('public health', 'Title, author or subject')],
        'Publication summaries from PubMed or Europe PMC. Each record identifies the index, journal and DOI when supplied.',
      ),
    ],
  ),
  desk(
    'entertainment',
    'Entertainment',
    'Culture & leisure',
    'Clapperboard',
    'Search films, recordings, podcasts, museum artworks, television guides and creator profiles.',
    [
      mode(
        'movies',
        'Films',
        'Wikidata',
        [q('Interstellar', 'Film title')],
        'Film catalogue records with the original Wikidata entries and related encyclopedia search.',
      ),
      mode(
        'music',
        'Recordings',
        'Apple Music · MusicBrainz',
        [q('Adele', 'Artist or recording')],
        'Recording credits and release dates from the US Apple Music storefront or the international MusicBrainz catalogue.',
      ),
      mode(
        'podcasts',
        'Podcasts',
        'Apple Podcasts',
        [q('technology', 'Podcast, host or topic')],
        'Podcast shows with publisher, genre, episode count, artwork and original RSS feed links.',
        300,
      ),
      mode(
        'artworks',
        'Museum artworks',
        'Art Institute of Chicago',
        [q('monet', 'Artist, work or movement')],
        'Open-access museum catalogue records with artist, medium, provenance and high-resolution IIIF imagery.',
      ),
      mode(
        'people',
        'People',
        'TVmaze',
        [q('Taylor', 'Person name')],
        'Television performer and creator profiles from TVmaze.',
      ),
      mode(
        'shows',
        'Television',
        'TVmaze',
        [q('The Office', 'Show title')],
        'Series, genres, running status and premiere information.',
      ),
    ],
  ),
  desk(
    'food',
    'Food',
    'Culture & leisure',
    'BookOpen',
    'Look up nutrition labels, full world recipes, grocery price inflation, food recalls and mapped restaurants.',
    [
      mode(
        'nutrition',
        'Nutrition label',
        'Open Food Facts',
        [field('barcode', 'Product barcode', '3017620422003', true)],
        'Community-submitted product label data per 100 g or 100 ml, as specified by the product.',
      ),
      mode(
        'dish-recipes',
        'World dishes',
        'TheMealDB',
        [q('curry', 'Dish or main ingredient')],
        'Measured ingredient lists, step-by-step preparation instructions, cuisine origin and recipe photos.',
      ),
      mode(
        'food-prices',
        'Grocery price index',
        'US BLS via FRED',
        [
          select('series', 'Food category', {
            CUSR0000SAF11: 'All groceries (food at home)',
            CUSR0000SAF111: 'Cereals & bakery products',
            CUSR0000SAF112: 'Meats, poultry, fish & eggs',
            CUSR0000SEFJ: 'Dairy & related products',
            CUSR0000SAF113: 'Fruits & vegetables',
            CUSR0000SEFV: 'Dining out (food away from home)',
          }),
          fredPeriod,
        ],
        'Compare official monthly consumer food price inflation across grocery categories.',
        300,
      ),
      mode(
        'recipes',
        'Cookbook reference',
        'Wikibooks Cookbook',
        [q('rice', 'Ingredient or dish')],
        'Cookbook recipes and ingredient pages with links to the original instructions.',
      ),
      mode(
        'restaurants',
        'Restaurants',
        'OpenStreetMap · Photon',
        [
          field('place', 'City or town', 'London', true),
          q('', 'Restaurant name (optional)'),
        ],
        'Mapped venues with their location and OpenStreetMap record.',
      ),
    ],
  ),
  desk(
    'careers',
    'Careers',
    'People & public life',
    'Portfolio',
    'Search live remote and employer job boards, labour-market wage benchmarks, internships and occupation profiles.',
    [
      mode(
        'remote-jobs',
        'Remote & global jobs',
        'Remotive · Arbeitnow',
        [
          select('board', 'Job board', {
            remotive: 'Remotive · global remote',
            arbeitnow: 'Arbeitnow · tech & Europe',
          }),
          q('engineer', 'Role, stack or company'),
        ],
        'Live remote and international vacancies with company, location requirements, salary when listed and direct links.',
        180,
      ),
      mode(
        'labor-market',
        'Wages & job openings',
        'US BLS via FRED',
        [
          select('series', 'Labour indicator', {
            CES0500000003: 'Average hourly earnings (USD/hr)',
            JTSJOL: 'Total nonfarm job openings (JOLTS)',
            UNRATE: 'Unemployment rate (%)',
            CIVPART: 'Labor force participation rate (%)',
            ICSA: 'Weekly initial jobless claims',
          }),
          fredPeriod,
        ],
        'Official Bureau of Labor Statistics macro wage growth, hiring demand and unemployment time series.',
        300,
      ),
      jobs('jobs', 'Employer boards'),
      jobs('internships', 'Internships', true),
      mode(
        'salary',
        'Salary profiles',
        'UK National Careers Service',
        [
          select('profile', 'Career profile', {
            'software-developer': 'Software developer',
            'data-analyst-statistician': 'Data analyst-statistician',
            'civil-engineer': 'Civil engineer',
            electrician: 'Electrician',
            'private-practice-accountant': 'Private practice accountant',
          }),
        ],
        'Typical UK starter-to-experienced pay and hours from the selected occupational profile.',
      ),
    ],
  ),
  desk(
    'government',
    'Government',
    'People & public life',
    'Filings',
    'Inspect federal agency budgets, open government datasets, public services, agency notices and parliamentary answers.',
    [
      mode(
        'federal-spending',
        'US agency budgets',
        'USAspending.gov',
        [q('', 'Agency name or code')],
        'Top-tier US federal agencies ranked by budget authority, obligated amounts, outlays and budget share.',
        300,
      ),
      mode(
        'open-datasets',
        'Open datasets',
        'data.gov.uk',
        [q('transport', 'Dataset topic or publisher')],
        'Official public-sector datasets with publisher, licence, format metadata and direct resource links.',
        300,
      ),
      mode(
        'worldbank-projects',
        'World Bank projects',
        'World Bank Projects',
        [q('infrastructure', 'Project topic or country')],
        'Funded international public infrastructure, governance and development projects with commitment totals.',
        300,
      ),
      mode(
        'un-sdgs',
        'UN SDG goals',
        'United Nations Statistics',
        [q('', 'Filter UN SDG goals')],
        'Official United Nations Sustainable Development Goals (SDG 1–17) policy benchmarks.',
      ),
      gov('services', 'Public services', 'passport'),
      mode(
        'rules',
        'Policies & notices',
        'US Federal Register',
        [q('', 'Agency or policy topic')],
        'Published rules, proposals and notices from federal agencies.',
      ),
      gov('publicrecords', 'Public records', ''),
      mode(
        'funding',
        'Public grants',
        'Grants.gov',
        [q('education', 'Grant topic')],
        'Open opportunities linked to the issuing agency and the original federal notice.',
      ),
    ],
  ),
];
export const groups = [...new Set(sectors.map((s) => s.group))];
export function sectorBySlug(slug: string) {
  return sectors.find((s) => s.slug === slug);
}
export function defaultValue(f: Field, now = Date.now()) {
  const offset: Record<string, number> = {
    '@today': 0,
    '@tomorrow': 1,
    '@aftertomorrow': 2,
    '@yesterday': -1,
  };
  return Object.hasOwn(offset, f.initial)
    ? new Date(now + offset[f.initial] * 86400000).toISOString().slice(0, 10)
    : f.initial;
}
export function travelPresets(
  id: string,
  network: string,
): Record<string, string> {
  const presets: Record<string, Record<string, Record<string, string>>> = {
    'ground-tickets': {
      regio: { from: 'Prague', to: 'Brno' },
      india: { from: 'Delhi', to: 'Jaipur' },
      flix: { from: 'Berlin', to: 'Prague' },
    },
    'rail-journeys': {
      ch: { from: 'Zürich HB', to: 'Bern' },
      fi: { from: 'Helsinki', to: 'Tampere' },
      india: { from: 'New Delhi', to: 'Jaipur' },
    },
    'station-board': {
      amtrak: { service: '1' },
      india: { service: '12952' },
      london: { service: '24' },
      hk: { service: 'HOK' },
    },
  };
  return presets[id]?.[network] || {};
}
export function fieldValues(m: Mode, p: URLSearchParams, now = Date.now()) {
  const network = m.fields.find((f) => f.key === 'network');
  const presets = network
    ? travelPresets(m.id, p.get('network') || network.initial)
    : {};
  return Object.fromEntries(
    m.fields.map((f) => [
      f.key,
      p.get(f.key) ?? presets[f.key] ?? defaultValue(f, now),
    ]),
  );
}
export function readFields(m: Mode, p: URLSearchParams, now = Date.now()) {
  const values: Record<string, string> = {};
  const submitted = fieldValues(m, p, now);
  for (const f of m.fields) {
    let v = submitted[f.key].trim();
    if (
      f.kind === 'airport' ||
      f.kind === 'country' ||
      f.key === 'region' ||
      f.key === 'ticker' ||
      f.key === 'vin' ||
      (m.id === 'weather-alerts' && f.key === 'area')
    )
      v = v.toUpperCase();
    if (v.length > 120 || /[\u0000-\u001f<>]/.test(v) || (f.required && !v))
      throw Error('Enter a valid ' + f.label.toLowerCase() + '.');
    if (
      f.key === 'q' &&
      !v &&
      [
        'conditions',
        'medicines',
        'adverse-events',
        'sec-fulltext',
        'papers',
        'biomed',
        'universities',
        'regulations',
        'music',
        'species',
        'destinations',
        'courses',
        'journals',
        'rust-crates',
        'podcasts',
        'artworks',
        'dish-recipes',
      ].includes(m.id)
    )
      throw Error('Enter a search term.');
    if (f.options && !Object.hasOwn(f.options, v))
      throw Error('Choose a listed ' + f.label.toLowerCase() + '.');
    if (
      v &&
      f.kind === 'date' &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(v) ||
        !Number.isFinite(Date.parse(v)) ||
        new Date(v).toISOString().slice(0, 10) !== v)
    )
      throw Error('Choose a valid calendar date.');
    if (
      f.kind === 'year' &&
      (!/^\d{4}$/.test(v) ||
        +v < 1984 ||
        +v > new Date(now).getUTCFullYear() + 1)
    )
      throw Error('Choose a supported model year from 1984 onward.');
    if (
      (f.kind === 'airport' && !/^[A-Z]{3}$/.test(v)) ||
      (f.kind === 'country' && !/^[A-Z]{2}$/.test(v)) ||
      (f.key === 'region' && v && !/^[A-Z]{2}$/.test(v)) ||
      (m.id === 'weather-alerts' && f.key === 'area' && v && !/^[A-Z]{2}$/.test(v))
    )
      throw Error('Enter a valid ' + f.label.toLowerCase() + '.');
    values[f.key] = v;
  }
  if (m.id === 'flights' && values.ages) {
    if (!/^(?:[0-9]|1[0-7])(?:,\s*(?:[0-9]|1[0-7]))*$/.test(values.ages))
      throw Error('Enter each child’s age from 0 to 17, separated by commas.');
    const ages = values.ages.split(',').map(Number);
    if (
      Number(values.adults) + ages.length > 9 ||
      ages.filter((a) => a < 2).length > Number(values.adults)
    )
      throw Error('Choose at most nine travellers and one infant per adult.');
    values.ages = ages.join(',');
  }
  if (
    ['flights', 'fare-calendar'].includes(m.id) &&
    (values.from === values.to ||
      !values.depart ||
      (m.id === 'fare-calendar'
        ? values.depart.slice(0, 7) < new Date(now).toISOString().slice(0, 7)
        : values.depart < new Date(now).toISOString().slice(0, 10)) ||
      (values.return && values.return < values.depart))
  )
    throw Error(
      'Choose different airports and a valid future travel date range.',
    );
  if (
    ['ground-tickets', 'rail-journeys'].includes(m.id) &&
    (!values.depart ||
      values.depart < new Date(now).toISOString().slice(0, 10) ||
      values.from.toLowerCase() === values.to.toLowerCase())
  )
    throw Error(
      'Choose different stations or cities and a current or future date.',
    );
  if (m.id === 'airport-board' && !values.day)
    throw Error('Choose a board date.');
  if (
    m.id === 'flight-status' &&
    (!values.day || !/^[A-Z0-9]{2}[ -]?\d{1,4}[A-Z]?$/i.test(values.flight))
  )
    throw Error(
      'Enter a scheduled airline flight number such as 6E 5218 and a departure date.',
    );
  if (
    m.id === 'hotels' &&
    (!values.arrival ||
      !values.leave ||
      values.leave <= values.arrival ||
      values.arrival < new Date(now).toISOString().slice(0, 10))
  )
    throw Error('Choose check-out after check-in and current or future dates.');
  if (
    m.id === 'satellite' &&
    (!values.day ||
      values.day > new Date(now).toISOString().slice(0, 10) ||
      values.day < '2000-02-24')
  )
    throw Error('Choose an imagery date between February 24, 2000 and today.');
  if (
    m.id === 'python-packages' &&
    !/^[a-zA-Z0-9](?:[a-zA-Z0-9._-]{0,98}[a-zA-Z0-9])?$/.test(values.package)
  )
    throw Error('Enter a Python package name.');
  if (
    ['vuln-scanner', 'npm-trends'].includes(m.id) &&
    !/^[a-zA-Z0-9@._/:-]{1,100}$/.test(values.pkg)
  )
    throw Error('Enter a valid package identifier.');
  if (
    m.id === 'company-financials' &&
    !/^[A-Z0-9.-]{1,10}$/.test(values.ticker)
  )
    throw Error('Enter a valid US stock ticker such as AAPL or NVDA.');
  if (m.id === 'vin-decoder' && !/^[A-HJ-NPR-Z0-9]{17}$/.test(values.vin))
    throw Error('Enter a 17-character VIN (letters I, O, and Q are not used).');
  if (m.id === 'fx-history' && values.base === values.target)
    throw Error('Choose two different currencies.');
  if (m.id === 'nutrition' && !/^\d{8,14}$/.test(values.barcode))
    throw Error('Enter the 8–14 digits printed under the barcode.');
  return values;
}
