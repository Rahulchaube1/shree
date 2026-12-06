import type { Chunk } from './types';
import {
  classifySourceTrust,
  getCleanDomain,
  type SourceTrustTier,
} from './trustScore';
import { citedSourceIds, validSourceLink } from './searchNotes';

export type AnswerHeading = {
  id: string;
  level: number;
  text: string;
};

export type ExtractedMetric = {
  value: string;
  context: string;
};

export type MatchedSectorBridge = {
  slug: string;
  name: string;
  toolId: string;
  toolLabel: string;
  reason: string;
};

export type DomainSummary = {
  domain: string;
  count: number;
  url: string;
  verified: boolean;
  tier: SourceTrustTier;
};

export type AnswerAnalysis = {
  wordCount: number;
  readingMinutes: number;
  headings: AnswerHeading[];
  keyMetrics: ExtractedMetric[];
  citationCoverage: number;
  sourceStats: {
    total: number;
    cited: number;
    verifiedPrimary: number;
    uniqueDomains: number;
    tiers: Record<SourceTrustTier, number>;
    dateSpan: string;
    topDomains: DomainSummary[];
  };
  matchedSectors: MatchedSectorBridge[];
};

export function slugifyHeading(text: string): string {
  const clean = text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/\[\d+(?:\s*,\s*\d+)*\]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 64);
  return clean || 'section';
}

const stripMarkdown = (raw: string) =>
  raw
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<citation[^>]*>\d+<\/citation>/gi, '')
    .replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function extractHeadings(markdown: string): AnswerHeading[] {
  const cleaned = markdown
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/```[\s\S]*?```/g, '');
  const headings: AnswerHeading[] = [];
  const used = new Map<string, number>();

  for (const line of cleaned.split('\n')) {
    const match = line.match(/^(#{2,4})\s+(.+?)\s*#*$/);
    if (!match) continue;
    const text = match[2]
      .replace(/<citation[^>]*>\d+<\/citation>/gi, '')
      .replace(/\[\d+(?:\s*,\s*\d+)*\]/g, '')
      .replace(/\*\*|__/g, '')
      .trim();
    if (!text || /^(sources|references|bibliography)$/i.test(text)) continue;
    const base = slugifyHeading(text);
    const seen = used.get(base) || 0;
    used.set(base, seen + 1);
    headings.push({
      id: seen ? `${base}-${seen + 1}` : base,
      level: match[1].length,
      text: text.slice(0, 90),
    });
  }
  return headings;
}

export function extractKeyMetrics(markdown: string): ExtractedMetric[] {
  const cleaned = markdown
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^#{1,6}\s+.*$/gm, '')
    .replace(/<citation[^>]*>\d+<\/citation>/gi, '')
    .replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*|__/g, '');

  const sentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/^[-*•|\s]+/, '').trim())
    .filter((s) => s.length >= 24 && s.length <= 280);

  // Match currencies ($3.2B, €500M, £12,000), percentages (42.5%, +18%), or quantified units (105 qubits, 1.5°C, 250 GW, 300 km/h)
  const metricRe =
    /(?:[$€£¥₹]\s?\d[\d,.]*(?:\s?(?:trillion|billion|million|thousand|[TBMK]))?\b|\b[+-]?\d+(?:\.\d+)?%|\b\d[\d,.]*\s?(?:trillion|billion|million|GW|MW|kW|GHz|MHz|qubits|nm|km\/h|mph|°C|°F|ppm|mg|mcg|mL|ms|GB|TB|PB)\b)/i;

  const metrics: ExtractedMetric[] = [];
  const seenValues = new Set<string>();

  for (const sentence of sentences) {
    const match = sentence.match(metricRe);
    if (!match) continue;
    const value = match[0].trim();
    const norm = value.toLowerCase();
    if (seenValues.has(norm)) continue;
    seenValues.add(norm);
    metrics.push({
      value,
      context: sentence.slice(0, 140),
    });
    if (metrics.length >= 6) break;
  }

  return metrics;
}

const SECTOR_MATCHERS: (MatchedSectorBridge & { pattern: RegExp })[] = [
  {
    slug: 'health',
    name: 'Health',
    toolId: 'medicines',
    toolLabel: 'FDA Medicines & Shortages',
    reason: 'Official FDA drug labels, shortages, FAERS signals & clinical trials',
    pattern:
      /\b(drug|medicine|medication|fda|clinical trial|vaccine|disease|symptom|cancer|diabetes|ibuprofen|insulin|antibiotic|hospital|who|medical|patient|therapy|dosage)\b/i,
  },
  {
    slug: 'technology',
    name: 'Technology',
    toolId: 'known-exploits',
    toolLabel: 'CISA KEV & NIST CVEs',
    reason: 'Live CISA exploits, NIST NVD CVEs, AI model cards & datasets',
    pattern:
      /\b(ai|llm|gpu|semiconductor|chip|quantum|cybersecurity|cve|vulnerability|ransomware|hugging face|neural|software|cloud|encryption|algorithm|model|hardware)\b/i,
  },
  {
    slug: 'business',
    name: 'Business',
    toolId: 'company-financials',
    toolLabel: 'SEC XBRL Financials',
    reason: 'Audited SEC 10-K/10-Q filings, XBRL revenue & full-text EDGAR search',
    pattern:
      /\b(stock|earnings|revenue|market cap|sec|10-k|10-q|edgar|ipo|merger|acquisition|startup|company|nvda|nvidia|apple|microsoft|tesla|valuation|shareholder|ceo)\b/i,
  },
  {
    slug: 'economics',
    name: 'Economics',
    toolId: 'imf-outlook',
    toolLabel: 'IMF Outlook & FRED Macro',
    reason: 'Official IMF WEO projections, FRED rates, CPI inflation & ECB FX',
    pattern:
      /\b(gdp|inflation|cpi|recession|interest rate|federal reserve|fed|treasury|imf|tariff|exchange rate|currency|unemployment|macroeconomic|central bank|debt)\b/i,
  },
  {
    slug: 'science',
    name: 'Science',
    toolId: 'preprints',
    toolLabel: 'arXiv Preprints & USGS',
    reason: 'Live arXiv papers, Crossref DOIs, USGS earthquakes & volcano alerts',
    pattern:
      /\b(physics|chemistry|biology|earthquake|volcano|seismic|quantum|genomics|crispr|experiment|peer[- ]reviewed|arxiv|laboratory|species|fossil)\b/i,
  },
  {
    slug: 'weather',
    name: 'Weather',
    toolId: 'forecast',
    toolLabel: 'Live Weather & Floods',
    reason: 'Open-Meteo forecasts, NOAA alerts, AQI & GloFAS river flood telemetry',
    pattern:
      /\b(weather|forecast|hurricane|typhoon|storm|rain|temperature|heatwave|drought|flood|air quality|aqi|wind|snow|climate)\b/i,
  },
  {
    slug: 'environment',
    name: 'Environment',
    toolId: 'river-discharge',
    toolLabel: 'Climate & Flood Monitors',
    reason: 'NASA EONET natural events, GloFAS river discharge & biodiversity',
    pattern:
      /\b(climate change|carbon|emissions|wildfire|deforestation|biodiversity|glacier|sea level|ecosystem|pollution|sustainability|sdg)\b/i,
  },
  {
    slug: 'energy',
    name: 'Energy',
    toolId: 'carbon-intensity',
    toolLabel: 'Grid Carbon & Power Mix',
    reason: 'Live GB carbon intensity, European power mix & fuel benchmarks',
    pattern:
      /\b(electricity|solar|wind power|nuclear|grid|battery|oil price|crude|natural gas|renewable|megawatt|gigawatt|energy transition|fossil fuel)\b/i,
  },
  {
    slug: 'real-estate',
    name: 'Real Estate',
    toolId: 'mortgages',
    toolLabel: 'Mortgage Rates & Housing',
    reason: 'FRED 30-year mortgage benchmarks, housing starts & loan simulator',
    pattern:
      /\b(mortgage|housing|real estate|home price|rent|property|refinance|down payment|reit|homebuyer|foreclosure)\b/i,
  },
  {
    slug: 'legal',
    name: 'Legal',
    toolId: 'judgments',
    toolLabel: 'Court Opinions & Rules',
    reason: 'CourtListener case law, Federal Register rules & US Congress bills',
    pattern:
      /\b(lawsuit|court|supreme court|statute|regulation|legislation|patent|antitrust|gdpr|compliance|contract|verdict|judge|attorney|legal)\b/i,
  },
  {
    slug: 'developer',
    name: 'Developer',
    toolId: 'vuln-scanner',
    toolLabel: 'OSV Audit & npm Trends',
    reason: 'Live OSV vulnerability checks, npm download velocity, PyPI & crates.io',
    pattern:
      /\b(npm|pypi|rust|crate|typescript|javascript|python|docker|kubernetes|react|nextjs|api|github|open source|dependency|package|compiler)\b/i,
  },
  {
    slug: 'space',
    name: 'Space',
    toolId: 'space-weather',
    toolLabel: 'Launches & Space Weather',
    reason: 'Live launch manifests, NOAA Kp geomagnetic index & NASA exoplanets',
    pattern:
      /\b(nasa|spacex|rocket|satellite|orbit|mars|moon|astronomy|exoplanet|telescope|james webb|asteroid|solar flare|aurora|iss)\b/i,
  },
  {
    slug: 'automotive',
    name: 'Automotive',
    toolId: 'vin-decoder',
    toolLabel: 'NHTSA VIN & Crash Ratings',
    reason: 'Official NHTSA 5-Star NCAP ratings, VIN decoding & vehicle recalls',
    pattern:
      /\b(car|vehicle|ev|electric vehicle|tesla|toyota|ford|vin|recall|crash test|nhtsa|horsepower|mpg|hybrid|battery range|automotive)\b/i,
  },
  {
    slug: 'travel',
    name: 'Travel',
    toolId: 'flight-status',
    toolLabel: 'Flights & Advisories',
    reason: 'Live flight status, airport boards, route explorer & travel advisories',
    pattern:
      /\b(flight|airline|airport|hotel|visa|passport|travel|destination|tokyo|paris|london|vacation|itinerary|luggage)\b/i,
  },
  {
    slug: 'academic',
    name: 'Academic',
    toolId: 'papers',
    toolLabel: 'Crossref & PubMed Papers',
    reason: 'Peer-reviewed DOIs, retraction checks, BibTeX & RIS citation exports',
    pattern:
      /\b(study|research paper|journal|citation|doi|literature review|meta-analysis|retraction|pubmed|phd|university|thesis)\b/i,
  },
  {
    slug: 'government',
    name: 'Government',
    toolId: 'federal-spending',
    toolLabel: 'USAspending & World Bank',
    reason: 'Federal agency budgets, World Bank projects, UN SDGs & open datasets',
    pattern:
      /\b(government|federal budget|policy|parliament|congress|senate|election|tax|public spending|united nations|treaty|ministry)\b/i,
  },
  {
    slug: 'food',
    name: 'Food',
    toolId: 'food-recalls',
    toolLabel: 'Food Recalls & Nutrition',
    reason: 'Official FDA food recalls, grocery CPI inflation & ingredient specs',
    pattern:
      /\b(food|nutrition|calorie|protein|recipe|restaurant|grocery|allergen|diet|organic|fda recall|coffee|cuisine)\b/i,
  },
  {
    slug: 'agriculture',
    name: 'Agriculture',
    toolId: 'agro-weather',
    toolLabel: 'Crop ET₀ & Ag Markets',
    reason: 'FAO evapotranspiration forecasts, soil moisture & staple commodity prices',
    pattern:
      /\b(agriculture|farming|crop|wheat|corn|soybean|irrigation|soil|harvest|fertilizer|livestock|grain)\b/i,
  },
  {
    slug: 'careers',
    name: 'Careers',
    toolId: 'remote-jobs',
    toolLabel: 'Live Jobs & ESCO Skills',
    reason: 'Live remote job boards, ESCO occupation taxonomy & compensation labs',
    pattern:
      /\b(salary|job|career|hiring|resume|interview|remote work|layoff|labor market|promotion|compensation|engineer role)\b/i,
  },
  {
    slug: 'sports',
    name: 'Sports',
    toolId: 'scores',
    toolLabel: 'Live Scores & Standings',
    reason: 'Live league standings, match schedules, cricket & team calendars',
    pattern:
      /\b(football|soccer|nba|nfl|cricket|tennis|formula 1|f1|olympics|championship|world cup|premier league|mlb|match|tournament)\b/i,
  },
  {
    slug: 'shopping',
    name: 'Shopping',
    toolId: 'product-recalls',
    toolLabel: 'CPSC Recalls & Offers',
    reason: 'Official CPSC safety recalls, retailer offers & unit-price calculator',
    pattern:
      /\b(buy|price|product|laptop|smartphone|iphone|headphones|warranty|consumer recall|cpsc|review|compare price|discount)\b/i,
  },
  {
    slug: 'education',
    name: 'Education',
    toolId: 'courses',
    toolLabel: 'Courses & Attainment',
    reason: 'Open university courses, scholarships, World Bank education indicators',
    pattern:
      /\b(university|college|scholarship|tuition|degree|curriculum|student|mooc|online course|school|literacy|exam)\b/i,
  },
  {
    slug: 'entertainment',
    name: 'Entertainment',
    toolId: 'movies',
    toolLabel: 'Film, TV, Music & Art',
    reason: 'Film & TV catalogues, podcasts & Art Institute of Chicago archives',
    pattern:
      /\b(movie|film|tv show|series|album|music|podcast|actor|director|box office|oscar|concert|museum|artwork)\b/i,
  },
  {
    slug: 'news',
    name: 'News',
    toolId: 'headlines',
    toolLabel: 'Wire Feeds & Fact Checks',
    reason: 'Multi-publisher headlines, fact-check desks & broadcast coverage',
    pattern:
      /\b(breaking news|headline|press release|journalism|fact[- ]check|geopolitics|conflict|summit|report)\b/i,
  },
];

export function matchRelevantSectors(
  question: string,
  markdown: string,
): MatchedSectorBridge[] {
  const haystack = `${question}\n${stripMarkdown(markdown).slice(0, 900)}`;
  const scored: { item: MatchedSectorBridge; hits: number }[] = [];

  for (const matcher of SECTOR_MATCHERS) {
    const qHits = (question.match(new RegExp(matcher.pattern.source, 'gi')) || [])
      .length;
    const bodyHits = (
      haystack.match(new RegExp(matcher.pattern.source, 'gi')) || []
    ).length;
    const score = qHits * 3 + bodyHits;
    if (score >= 2) {
      scored.push({
        item: {
          slug: matcher.slug,
          name: matcher.name,
          toolId: matcher.toolId,
          toolLabel: matcher.toolLabel,
          reason: matcher.reason,
        },
        hits: score,
      });
    }
  }

  return scored
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 3)
    .map((s) => s.item);
}

export function analyzeAnswer(
  question: string,
  markdown: string,
  sources: Chunk[],
): AnswerAnalysis {
  const plain = stripMarkdown(markdown);
  const wordCount = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = Math.max(1, Math.round(wordCount / 220));
  const headings = extractHeadings(markdown);
  const keyMetrics = extractKeyMetrics(markdown);

  // Citation coverage: % of substantive lines/sentences containing at least one citation
  const body = markdown
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^#{1,6}\s+.*$/gm, '');
  const statements = body
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40 && !/^[-*•|:\s]+$/.test(s));
  const citedStatements = statements.filter((s) =>
    /(?:<citation[^>]*>\d+<\/citation>|\[\d+(?:\s*,\s*\d+)*\])/.test(s),
  ).length;
  const citationCoverage =
    statements.length > 0 && sources.length > 0
      ? Math.round((citedStatements / statements.length) * 100)
      : 0;

  const citedIds = new Set(citedSourceIds(markdown, sources));
  const seenUrls = new Set<string>();
  const citedUrls = new Set<string>();
  const domainMap = new Map<string, DomainSummary>();
  const tiers: Record<SourceTrustTier, number> = {
    academic: 0,
    official: 0,
    editorial: 0,
    community: 0,
    web: 0,
  };
  let verifiedPrimary = 0;
  const dates: string[] = [];

  sources.forEach((s, idx) => {
    const href = validSourceLink(s.metadata?.url);
    if (!href) return;
    const isCited = citedIds.has(idx + 1);
    if (isCited) citedUrls.add(href);
    if (seenUrls.has(href)) return;
    seenUrls.add(href);

    const trust = classifySourceTrust(href);
    tiers[trust.tier]++;
    if (trust.verified) verifiedPrimary++;

    const domain = getCleanDomain(href) || 'source';
    const existing = domainMap.get(domain);
    if (existing) {
      existing.count++;
    } else {
      domainMap.set(domain, {
        domain,
        count: 1,
        url: href,
        verified: trust.verified,
        tier: trust.tier,
      });
    }

    const pub = s.metadata?.publishedAt;
    if (typeof pub === 'string' && pub) {
      const yearMatch = pub.match(/\b(19|20)\d{2}\b/);
      if (yearMatch) dates.push(yearMatch[0]);
    }
  });

  dates.sort();
  const dateSpan =
    dates.length > 1 && dates[0] !== dates[dates.length - 1]
      ? `${dates[0]}–${dates[dates.length - 1]}`
      : dates[0] || '';

  return {
    wordCount,
    readingMinutes,
    headings,
    keyMetrics,
    citationCoverage,
    sourceStats: {
      total: seenUrls.size,
      cited: citedUrls.size,
      verifiedPrimary,
      uniqueDomains: domainMap.size,
      tiers,
      dateSpan,
      topDomains: [...domainMap.values()]
        .sort((a, b) => Number(b.verified) - Number(a.verified) || b.count - a.count)
        .slice(0, 6),
    },
    matchedSectors: matchRelevantSectors(question, markdown),
  };
}

export function citedBibtex(text: string, sources: Chunk[]): string {
  const seen = new Set<string>();
  const entries: string[] = [];
  const ids = citedSourceIds(text, sources);
  const targetIndices = ids.length
    ? ids
    : sources.map((_, i) => i + 1).slice(0, 12);

  for (const index of targetIndices) {
    const meta = sources[index - 1]?.metadata;
    const url = validSourceLink(meta?.url);
    if (!url || url.startsWith('file_id://') || seen.has(url)) continue;
    seen.add(url);
    const domain = getCleanDomain(url).replace(/[^a-z0-9]/gi, '') || 'source';
    const pub = String(meta?.publishedAt || '');
    const year = pub.match(/\b(19|20)\d{2}\b/)?.[0] || String(new Date().getFullYear());
    const cleanField = (v: unknown) =>
      String(v || '')
        .replace(/[{}]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    const title = cleanField(meta?.title) || domain;
    const author = cleanField(meta?.author) || getCleanDomain(url);
    entries.push(
      [
        `@misc{${domain}${year}_${index},`,
        `  title = {${title}},`,
        `  author = {${author}},`,
        `  year = {${year}},`,
        `  howpublished = {\\url{${url}}},`,
        `  note = {Accessed via Qknows}`,
        `}`,
      ].join('\n'),
    );
  }
  return entries.join('\n\n') + (entries.length ? '\n' : '');
}

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buildPrintableHtml(
  question: string,
  markdown: string,
  sources: Chunk[],
): string {
  const cleaned = markdown
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/<citation[^>]*>(\d+)<\/citation>/gi, '[$1]');

  const lines = cleaned.split('\n');
  const htmlParts: string[] = [];
  let inList = false;

  const formatInline = (text: string) =>
    escapeHtml(text)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, '<sup class="cite">[$1]</sup>');

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.+)$/);
    if (h) {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
      const lvl = Math.min(4, h[1].length + 1);
      htmlParts.push(`<h${lvl}>${formatInline(h[2])}</h${lvl}>`);
      continue;
    }
    if (/^[-*•]\s+/.test(line)) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      htmlParts.push(`<li>${formatInline(line.replace(/^[-*•]\s+/, ''))}</li>`);
      continue;
    }
    if (inList) {
      htmlParts.push('</ul>');
      inList = false;
    }
    htmlParts.push(`<p>${formatInline(line)}</p>`);
  }
  if (inList) htmlParts.push('</ul>');

  const sourceRows = sources
    .map((s, i) => {
      const href = validSourceLink(s.metadata?.url);
      if (!href) return '';
      const trust = classifySourceTrust(href);
      return `<li><span class="badge">${escapeHtml(trust.label)}</span> <strong>${escapeHtml(s.metadata?.title || trust.domain)}</strong> — <a href="${escapeHtml(href)}">${escapeHtml(href)}</a></li>`;
    })
    .filter(Boolean);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(question)} — Qknows Research Brief</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #18181b; max-width: 780px; margin: 36px auto; padding: 0 20px; line-height: 1.65; }
    header { border-bottom: 2px solid #0d9488; padding-bottom: 14px; margin-bottom: 24px; }
    .kicker { font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: #0f766e; font-weight: 700; margin: 0 0 6px; }
    h1 { font-size: 24px; line-height: 1.3; margin: 0; }
    h2, h3, h4 { margin-top: 22px; color: #0f172a; }
    code { background: #f4f4f5; padding: 2px 5px; border-radius: 4px; font-size: 0.9em; }
    .cite { color: #0f766e; font-weight: 600; }
    .sources { margin-top: 32px; padding-top: 16px; border-top: 1px solid #e4e4e7; }
    .sources ol { padding-left: 20px; font-size: 13px; }
    .sources li { margin-bottom: 8px; word-break: break-word; }
    .badge { display: inline-block; font-size: 11px; padding: 1px 7px; border-radius: 999px; background: #f0fdfa; color: #0f766e; border: 1px solid #99f6e4; margin-right: 4px; }
    @media print { body { margin: 16px; } a { color: #0f766e; text-decoration: none; } }
  </style>
</head>
<body>
  <header>
    <p class="kicker">Qknows Verified Answer Dossier · ${new Date().toISOString().slice(0, 10)}</p>
    <h1>${escapeHtml(question)}</h1>
  </header>
  <main>${htmlParts.join('\n')}</main>
  ${sourceRows.length ? `<section class="sources"><h2>Sources (${sourceRows.length})</h2><ol>${sourceRows.join('\n')}</ol></section>` : ''}
</body>
</html>`;
}
