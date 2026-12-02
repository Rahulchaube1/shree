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
export const sectors: Sector[] = [
  desk(
    'health',
    'Health',
    'People & public life',
    'ShieldCheck',
    'Look up health conditions, medicine labels, and registered medical studies.',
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
    'Explore AI models, software releases and hardware you can look up by product.',
    [
      mode(
        'models',
        'AI models',
        'Hugging Face',
        [q('whisper', 'Model or organisation')],
        'Public model cards with publisher tags and download counts.',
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
    'Read scientific publications and inspect observations behind current discoveries.',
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
      research('astronomy'),
      releases('scientific discovery'),
    ],
  ),
  desk(
    'education',
    'Education',
    'People & public life',
    'GraduationCap',
    'Find courses, universities and scholarship guidance from education providers and registries.',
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
      gov('scholarships', 'Scholarships', 'scholarship'),
    ],
  ),
  desk(
    'legal',
    'Legal',
    'People & public life',
    'Landmark',
    'Read legal texts and court decisions with their jurisdiction and original citation.',
    [
      mode(
        'regulations',
        'Regulations',
        'US eCFR',
        [q('privacy', 'Regulatory text')],
        'Search the current US Code of Federal Regulations by section and subject.',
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
    'Research registered entities, startup cohorts and published funding opportunities.',
    [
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
    'Compare growth, inflation and labour indicators across countries and reporting years.',
    [
      wb('macro', 'Economic indicators', {
        'NY.GDP.MKTP.CD': 'GDP · current US dollars',
        'NY.GDP.MKTP.KD.ZG': 'Real GDP growth · %',
        'FP.CPI.TOTL.ZG': 'Consumer inflation · %',
        'SL.UEM.TOTL.ZS': 'Unemployment · %',
        'NY.GDP.PCAP.CD': 'GDP per person · current US dollars',
      }),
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
    'Track current headlines, compare reporting, and open the original investigations.',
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
    'Compare fares, follow departures and find your way around a destination.',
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
    'Search retailer catalogues, inspect variants, and compare published prices.',
    [
      products('offers', 'Product offers'),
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
    'Follow scoreboards, team statistics and standings by competition.',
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
    ],
  ),
  desk(
    'real-estate',
    'Real Estate',
    'Markets & industry',
    'Landmark',
    'Look up recorded property sales and follow housing prices across reporting periods.',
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
    'Explore local forecasts, hour-by-hour conditions and satellite imagery.',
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
    'Explore biodiversity records, atmospheric observations and land-use indicators.',
    [
      mode(
        'species',
        'Biodiversity',
        'GBIF',
        [q('orchid', 'Species or common name')],
        'GBIF taxonomic records with accepted names, rank and classification.',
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
      }),
    ],
  ),
  desk(
    'agriculture',
    'Agriculture',
    'Earth & resources',
    'Resources',
    'Research crops and farming, chart production indicators and follow commodity contracts.',
    [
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
    'Inspect electricity prices, generation mix and energy markets.',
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
        'generation',
        'Generation mix',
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
    'Compare vehicle specifications, electric efficiency and manufacturer recalls.',
    [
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
    'Explore mission imagery, upcoming launches and satellite orbital records.',
    [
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
    'Find code repositories, package releases and API documentation.',
    [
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
    'Find publications and journals, inspect citation counts and export references.',
    [
      research('renewable energy'),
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
    'Search films, recordings and people with links to the original catalogues.',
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
    'Look up packaged-food nutrition, find recipes and locate restaurants.',
    [
      mode(
        'nutrition',
        'Nutrition label',
        'Open Food Facts',
        [field('barcode', 'Product barcode', '3017620422003', true)],
        'Community-submitted product label data per 100 g or 100 ml, as specified by the product.',
      ),
      mode(
        'recipes',
        'Recipes',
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
    'Find employer-posted roles and internships and check published salary ranges.',
    [
      jobs('jobs', 'Jobs'),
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
    'Look up public services, agency notices and released government records.',
    [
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
    if (f.kind === 'airport' || f.kind === 'country' || f.key === 'region')
      v = v.toUpperCase();
    if (v.length > 120 || /[\u0000-\u001f<>]/.test(v) || (f.required && !v))
      throw Error('Enter a valid ' + f.label.toLowerCase() + '.');
    if (
      f.key === 'q' &&
      !v &&
      [
        'conditions',
        'medicines',
        'papers',
        'biomed',
        'universities',
        'regulations',
        'music',
        'species',
        'destinations',
        'courses',
        'journals',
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
      (f.key === 'region' && v && !/^[A-Z]{2}$/.test(v))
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
  if (m.id === 'nutrition' && !/^\d{8,14}$/.test(values.barcode))
    throw Error('Enter the 8–14 digits printed under the barcode.');
  return values;
}
