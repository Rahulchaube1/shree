export type TrustTier = 'official' | 'institutional' | 'community';

export type SourceMeta = {
  domain: string;
  tier: TrustTier;
  badge: string;
  verified: boolean;
  note: string;
};

const officialSuffixes = [
  '.gov',
  '.gov.uk',
  '.gc.ca',
  '.parliament.uk',
  '.mil',
  '.int',
  '.edu',
  '.ac.uk',
];

const officialHosts = new Set([
  'api.fda.gov',
  'open.fda.gov',
  'fda.gov',
  'clinicaltrials.gov',
  'medlineplus.gov',
  'nlm.nih.gov',
  'ncbi.nlm.nih.gov',
  'pubmed.ncbi.nlm.nih.gov',
  'sec.gov',
  'data.sec.gov',
  'fiscaldata.treasury.gov',
  'api.fiscaldata.treasury.gov',
  'usaspending.gov',
  'api.usaspending.gov',
  'cisa.gov',
  'nvd.nist.gov',
  'nasa.gov',
  'ssd-api.jpl.nasa.gov',
  'eonet.gsfc.nasa.gov',
  'exoplanetarchive.ipac.caltech.edu',
  'noaa.gov',
  'swpc.noaa.gov',
  'services.swpc.noaa.gov',
  'weather.gov',
  'api.weather.gov',
  'usgs.gov',
  'earthquake.usgs.gov',
  'nhtsa.gov',
  'api.nhtsa.gov',
  'vpic.nhtsa.dot.gov',
  'fueleconomy.gov',
  'federalregister.gov',
  'ecfr.gov',
  'saferproducts.gov',
  'cpsc.gov',
  'grants.gov',
  'legislation.gov.uk',
  'gov.uk',
  'data.gov.uk',
  'environment.data.gov.uk',
  'check-for-flooding.service.gov.uk',
  'nationalcareers.service.gov.uk',
  'bills.parliament.uk',
  'questions-statements.parliament.uk',
  'laws-lois.justice.gc.ca',
  'fred.stlouisfed.org',
  'worldbank.org',
  'data.worldbank.org',
  'api.worldbank.org',
  'gdacs.org',
  'news.un.org',
  'unstats.un.org',
  'sdgs.un.org',
  'who.int',
  'ghoapi.azureedge.net',
  'services.nvd.nist.gov',
  'efts.sec.gov',
  'volcanoes.usgs.gov',
  'search.worldbank.org',
  'projects.worldbank.org',
  'imf.org',
  'fao.org',
  'met.no',
  'tfl.gov.uk',
  'transport.nsw.gov.au',
  'nyc.gov',
  'data.cityofnewyork.us',
]);

const institutionalHosts = new Set([
  'crossref.org',
  'api.crossref.org',
  'doi.org',
  'arxiv.org',
  'export.arxiv.org',
  'ebi.ac.uk',
  'europepmc.org',
  'gbif.org',
  'ror.org',
  'gleif.org',
  'osv.dev',
  'api.osv.dev',
  'energy-charts.info',
  'api.energy-charts.info',
  'carbonintensity.org.uk',
  'api.carbonintensity.org.uk',
  'neso.energy',
  'frankfurter.dev',
  'api.frankfurter.dev',
  'freddiemac.com',
  'imf.org',
  'eia.gov',
  'celestrak.org',
  'artic.edu',
  'api.artic.edu',
  'pypi.org',
  'crates.io',
  'npmjs.com',
  'api.npmjs.org',
  'github.com',
  'developer.mozilla.org',
  'huggingface.co',
  'bbc.co.uk',
  'bbc.com',
  'npr.org',
  'aljazeera.com',
  'dw.com',
  'euronews.com',
  'espn.com',
  'espncricinfo.com',
  'courtlistener.com',
  'caselaw.nationalarchives.gov.uk',
  'indiankanoon.org',
  'altnews.in',
  'fullfact.org',
  'factcheck.org',
  'learn.mit.edu',
  'open-meteo.com',
  'air-quality-api.open-meteo.com',
  'marine-api.open-meteo.com',
  'flood-api.open-meteo.com',
]);

const publisherDomains: [RegExp, string][] = [
  [/World Health Organization|WHO/i, 'who.int'],
  [/United Nations|UN SDG/i, 'sdgs.un.org'],
  [/NIST NVD/i, 'nvd.nist.gov'],
  [/Hacker News/i, 'news.ycombinator.com'],
  [/GloFAS/i, 'open-meteo.com'],
  [/IMF World Economic/i, 'imf.org'],
  [/US FDA|FAERS/i, 'fda.gov'],
  [/MedlinePlus/i, 'medlineplus.gov'],
  [/ClinicalTrials/i, 'clinicaltrials.gov'],
  [/CISA KEV/i, 'cisa.gov'],
  [/Hugging Face/i, 'huggingface.co'],
  [/GitHub/i, 'github.com'],
  [/npm/i, 'npmjs.com'],
  [/PyPI|Python Package Index/i, 'pypi.org'],
  [/crates\.io/i, 'crates.io'],
  [/OSV\.dev/i, 'osv.dev'],
  [/MDN Web Docs/i, 'developer.mozilla.org'],
  [/USGS|Geological Survey/i, 'usgs.gov'],
  [/NASA|JPL|EONET|Exoplanet|Worldview/i, 'nasa.gov'],
  [/NOAA|SWPC/i, 'noaa.gov'],
  [/National Weather Service|NWS/i, 'weather.gov'],
  [/arXiv/i, 'arxiv.org'],
  [/Crossref/i, 'crossref.org'],
  [/PubMed|Europe PMC/i, 'pubmed.ncbi.nlm.nih.gov'],
  [/World Bank|UNESCO/i, 'worldbank.org'],
  [/MIT Learn/i, 'learn.mit.edu'],
  [/Research Organization Registry|ROR/i, 'ror.org'],
  [/GOV\.UK|FCDO|National Careers/i, 'gov.uk'],
  [/UK Parliament/i, 'parliament.uk'],
  [/legislation\.gov\.uk/i, 'legislation.gov.uk'],
  [/Federal Register/i, 'federalregister.gov'],
  [/eCFR/i, 'ecfr.gov'],
  [/Justice Laws Canada/i, 'laws-lois.justice.gc.ca'],
  [/Court/i, 'courtlistener.com'],
  [/SEC EDGAR/i, 'sec.gov'],
  [/GLEIF/i, 'gleif.org'],
  [/Y Combinator|YC OSS/i, 'ycombinator.com'],
  [/Grants\.gov/i, 'grants.gov'],
  [/US Treasury|Fiscal Data/i, 'fiscaldata.treasury.gov'],
  [/USAspending/i, 'usaspending.gov'],
  [/data\.gov\.uk/i, 'data.gov.uk'],
  [/FRED|Freddie Mac|IMF|EIA|BLS|Census/i, 'fred.stlouisfed.org'],
  [/Frankfurter|ECB/i, 'frankfurter.dev'],
  [/BBC/i, 'bbc.co.uk'],
  [/UN News/i, 'news.un.org'],
  [/NPR/i, 'npr.org'],
  [/Al Jazeera/i, 'aljazeera.com'],
  [/Deutsche Welle/i, 'dw.com'],
  [/GDACS/i, 'gdacs.org'],
  [/ESPNcricinfo/i, 'espncricinfo.com'],
  [/ESPN/i, 'espn.com'],
  [/Jolpica F1|Formula 1/i, 'formula1.com'],
  [/CPSC/i, 'cpsc.gov'],
  [/Open Library/i, 'openlibrary.org'],
  [/NYC Department/i, 'nyc.gov'],
  [/MET Norway/i, 'met.no'],
  [/Open-Meteo/i, 'open-meteo.com'],
  [/UK Environment Agency/i, 'environment.data.gov.uk'],
  [/GBIF/i, 'gbif.org'],
  [/FAO/i, 'fao.org'],
  [/Fraunhofer|Energy-Charts/i, 'energy-charts.info'],
  [/Carbon Intensity|National Energy System|NESO/i, 'carbonintensity.org.uk'],
  [/Yahoo Finance/i, 'finance.yahoo.com'],
  [/NHTSA/i, 'nhtsa.gov'],
  [/Department of Energy/i, 'fueleconomy.gov'],
  [/Launch Library|Space Devs/i, 'thespacedevs.com'],
  [/CelesTrak/i, 'celestrak.org'],
  [/Wikidata/i, 'wikidata.org'],
  [/Wikivoyage/i, 'wikivoyage.org'],
  [/Wikibooks/i, 'wikibooks.org'],
  [/Apple Music|Apple Podcasts/i, 'podcasts.apple.com'],
  [/Art Institute of Chicago/i, 'artic.edu'],
  [/TVmaze/i, 'tvmaze.com'],
  [/Open Food Facts/i, 'openfoodfacts.org'],
  [/TheMealDB/i, 'themealdb.com'],
  [/OpenStreetMap/i, 'openstreetmap.org'],
  [/Nager\.Date/i, 'date.nager.at'],
  [/Remotive/i, 'remotive.com'],
  [/Arbeitnow/i, 'arbeitnow.com'],
  [/OpenSky/i, 'opensky-network.org'],
  [/Cirium|FlightStats/i, 'flightstats.com'],
  [/Euronews/i, 'euronews.com'],
  [/Qknows/i, 'qknow.everestqai.com'],
];

export function extractDomain(url?: string, sourceName?: string): string {
  if (url) {
    try {
      const host = new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
      if (host && host.includes('.')) return host;
    } catch {
      // fall through to publisher mapping
    }
  }
  if (sourceName) {
    for (const [re, domain] of publisherDomains) {
      if (re.test(sourceName)) return domain;
    }
  }
  return '';
}

export function faviconUrl(domain: string): string {
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) return '';
  return `https://s2.googleusercontent.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

export function classifySource(url?: string, sourceName?: string): SourceMeta {
  const domain = extractDomain(url, sourceName);
  const root = domain.replace(/^(?:api|data|www|feeds|export|site\.api|services|vpic|bills-api|air-quality-api|marine-api|catalog)\./i, '');

  const isOfficial =
    officialHosts.has(domain) ||
    officialHosts.has(root) ||
    officialSuffixes.some((sfx) => domain.endsWith(sfx) || root.endsWith(sfx));

  if (isOfficial) {
    return {
      domain,
      tier: 'official',
      badge: 'Verified official',
      verified: true,
      note: 'Primary government, regulatory, intergovernmental or public registry source.',
    };
  }

  const isInstitutional =
    institutionalHosts.has(domain) ||
    institutionalHosts.has(root) ||
    [...institutionalHosts].some(
      (h) => domain.endsWith('.' + h) || root.endsWith('.' + h),
    );

  if (isInstitutional) {
    return {
      domain,
      tier: 'institutional',
      badge: 'Verified primary',
      verified: true,
      note: 'Authoritative scientific archive, registry, central-bank feed or primary publisher.',
    };
  }

  return {
    domain,
    tier: 'community',
    badge: 'Open catalogue',
    verified: false,
    note: 'Open directory, community-maintained dataset or market aggregator — verify critical details at the primary source.',
  };
}
