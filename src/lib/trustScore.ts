import type { Chunk } from './types';

export type SourceTrustTier =
  | 'academic'
  | 'official'
  | 'editorial'
  | 'community'
  | 'web';

export interface SourceTrustMeta {
  tier: SourceTrustTier;
  label: string;
  domain: string;
  verified: boolean;
  reason: string;
}

export interface ClaimVerification {
  claim: string;
  citedIndices: number[];
  status: 'matched' | 'partial' | 'unmatched';
  overlap: number; // 0-100
  matchedQuote: string;
  sourceTitle: string;
  sourceUrl: string;
}

const ACADEMIC_DOMAINS = [
  'arxiv.org',
  'nature.com',
  'science.org',
  'ieee.org',
  'acm.org',
  'nih.gov',
  'pubmed.ncbi.nlm.nih.gov',
  'springer.com',
  'sciencedirect.com',
  'biorxiv.org',
  'medrxiv.org',
  'ssrn.com',
  'semanticscholar.org',
  'thelancet.com',
  'nejm.org',
  'bmj.com',
  'pnas.org',
  'cell.com',
  'plos.org',
  'crossref.org',
  'orcid.org',
  'mit.edu',
  'stanford.edu',
  'harvard.edu',
  'ox.ac.uk',
  'cam.ac.uk',
];

const OFFICIAL_DOMAINS = [
  'sec.gov',
  'nasa.gov',
  'fda.gov',
  'cdc.gov',
  'usgs.gov',
  'noaa.gov',
  'nist.gov',
  'cisa.gov',
  'nhtsa.gov',
  'congress.gov',
  'clinicaltrials.gov',
  'uspto.gov',
  'fred.stlouisfed.org',
  'federalreserve.gov',
  'bls.gov',
  'census.gov',
  'who.int',
  'worldbank.org',
  'imf.org',
  'un.org',
  'oecd.org',
  'bis.org',
  'europa.eu',
  'ecb.europa.eu',
  'esa.int',
  'gov.uk',
  'gov.in',
  'sebi.gov.in',
  'rbi.org.in',
  'patents.google.com',
  'osv.dev',
  'iso.org',
  'ietf.org',
  'rfc-editor.org',
  'w3.org',
  'mozilla.org',
  'python.org',
  'nodejs.org',
  'britannica.com',
];

const EDITORIAL_DOMAINS = [
  'reuters.com',
  'apnews.com',
  'bbc.co.uk',
  'bbc.com',
  'bloomberg.com',
  'ft.com',
  'wsj.com',
  'nytimes.com',
  'theguardian.com',
  'washingtonpost.com',
  'aljazeera.com',
  'npr.org',
  'pbs.org',
  'dw.com',
  'france24.com',
  'thehindu.com',
  'indianexpress.com',
  'kathmandupost.com',
  'thehimalayantimes.com',
  'myrepublica.nagariknetwork.com',
  'onlinekhabar.com',
  'wired.com',
  'theverge.com',
  'arstechnica.com',
  'techcrunch.com',
  'cnbc.com',
  'economist.com',
  'forbes.com',
  'time.com',
  'variety.com',
  'espncricinfo.com',
  'cricbuzz.com',
  'abcnews.go.com',
  'cbsnews.com',
  'nbcnews.com',
];

const PUBLISHER_REASONS: Record<string, string> = {
  'bbc.com': 'is trusted for edited international news, sport and factual reporting.',
  'bbc.co.uk': 'is trusted for edited international news, sport and factual reporting.',
  'reuters.com': 'is an international news agency known for independent factual wire reporting.',
  'apnews.com': 'is a global news cooperative trusted for impartial breaking and factual reporting.',
  'britannica.com': 'is a fact-checked reference encyclopedia edited by subject-matter scholars.',
  'nature.com': 'is a peer-reviewed multidisciplinary scientific journal.',
  'science.org': 'publishes peer-reviewed scientific research from AAAS.',
  'arxiv.org': 'hosts open-access research preprints across physics, CS, and mathematics.',
  'sec.gov': 'is the official US Securities and Exchange Commission regulatory filing registry.',
  'fda.gov': 'is the official US Food and Drug Administration safety and drug registry.',
  'who.int': 'is the World Health Organization official global public-health authority.',
  'imf.org': 'publishes official International Monetary Fund macroeconomic data and forecasts.',
  'worldbank.org': 'publishes official World Bank global development and economic statistics.',
  'nytimes.com': 'is an established newsroom with editorial fact-checking and corrections policies.',
  'theguardian.com': 'is an established international news publisher with editorial standards.',
  'aljazeera.com': 'is an international news broadcaster covering global affairs and regional reporting.',
  'kathmandupost.com': 'is an established daily newspaper covering Nepal politics, economy and civic affairs.',
  'thehindu.com': 'is an established national newspaper known for editorial journalism.',
  'cricbuzz.com': 'is a dedicated sports publisher for live cricket scores and match coverage.',
  'espncricinfo.com': 'is an established international cricket journalism and statistics authority.',
  'wikipedia.org': 'is a community-edited encyclopedia — cross-check key facts with its primary citations.',
};

const COMMUNITY_DOMAINS = [
  'wikipedia.org',
  'github.com',
  'news.ycombinator.com',
  'reddit.com',
  'stackoverflow.com',
  'medium.com',
  'substack.com',
  'x.com',
  'twitter.com',
  'quora.com',
];

export const getCleanDomain = (url: string): string => {
  if (url?.startsWith('file_id://')) return 'Uploaded File';
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
};

function reasonFor(domain: string, fallback: string): string {
  for (const [key, desc] of Object.entries(PUBLISHER_REASONS)) {
    if (domain === key || domain.endsWith(`.${key}`)) {
      return `${domain} ${desc}`;
    }
  }
  return `${domain || 'This source'} ${fallback}`;
}

export const classifySourceTrust = (url: string): SourceTrustMeta => {
  if (url?.startsWith('file_id://')) {
    return {
      tier: 'official',
      label: 'Your Document',
      domain: 'Uploaded File',
      verified: false,
      reason: 'Uploaded directly from your workspace for this session.',
    };
  }

  const domain = getCleanDomain(url);

  if (
    ACADEMIC_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`)) ||
    domain.endsWith('.edu') ||
    domain.endsWith('.ac.uk')
  ) {
    return {
      tier: 'academic',
      label: 'Academic',
      domain,
      verified: true,
      reason: reasonFor(
        domain,
        'is a recognized academic, university, or peer-reviewed research publisher.',
      ),
    };
  }

  if (
    OFFICIAL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`)) ||
    domain.endsWith('.gov') ||
    domain.endsWith('.gov.uk') ||
    domain.endsWith('.gov.in')
  ) {
    return {
      tier: 'official',
      label: 'Primary Ref',
      domain,
      verified: true,
      reason: reasonFor(
        domain,
        'is an official government, regulatory, standards, or primary reference authority.',
      ),
    };
  }

  if (EDITORIAL_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) {
    return {
      tier: 'editorial',
      label: 'Editorial',
      domain,
      verified: false,
      reason: reasonFor(
        domain,
        'is an established editorial newsroom with published reporting standards.',
      ),
    };
  }

  if (COMMUNITY_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) {
    return {
      tier: 'community',
      label: 'Community',
      domain,
      verified: false,
      reason: reasonFor(
        domain,
        'is a community or user-contributed platform — verify key claims against primary sources.',
      ),
    };
  }

  return {
    tier: 'web',
    label: 'Web Source',
    domain,
    verified: false,
    reason: reasonFor(
      domain,
      'is a public web page retrieved in real time — open the original link to verify context.',
    ),
  };
};

const tokenize = (text: string): Set<string> => {
  const stop = new Set([
    'the', 'and', 'for', 'that', 'with', 'from', 'this', 'have', 'are', 'was',
    'were', 'been', 'will', 'into', 'over', 'also', 'more', 'than', 'about',
    'which', 'their', 'there', 'they', 'when', 'what', 'where', 'your', 'can',
    'has', 'its', 'but', 'not', 'all', 'one', 'two', 'such', 'most', 'used',
  ]);
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stop.has(w)),
  );
};

export const verifyAnswerClaims = (
  markdownText: string,
  sources: Chunk[],
): {
  overallScore: number;
  matchedCount: number;
  totalClaims: number;
  claims: ClaimVerification[];
} => {
  if (!markdownText || sources.length === 0) {
    return { overallScore: 0, matchedCount: 0, totalClaims: 0, claims: [] };
  }

  // Extract sentences or bullet claims containing citations or substantive statements
  const cleaned = markdownText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^>.*$/gm, '')
    .replace(/^#{1,4}\s+.*$/gm, '');

  const rawLines = cleaned
    .split(/\n+/)
    .map((l) => l.replace(/^[-*•]\s+/, '').trim())
    .filter((l) => l.length > 35);

  const claims: ClaimVerification[] = [];

  for (const line of rawLines.slice(0, 8)) {
    const citedIndices: number[] = [];
    const citeMatches = [
      ...line.matchAll(/<citation[^>]*>(\d+)<\/citation>/gi),
      ...line.matchAll(/\[(\d+)\]/g),
    ];
    for (const m of citeMatches) {
      const n = parseInt(m[1], 10);
      if (!isNaN(n) && n > 0 && n <= sources.length && !citedIndices.includes(n)) {
        citedIndices.push(n);
      }
    }

    const plainClaim = line
      .replace(/<citation[^>]*>\d+<\/citation>/gi, '')
      .replace(/\[\d+\]/g, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();

    if (plainClaim.length < 30) continue;

    const claimTokens = tokenize(plainClaim);
    const candidateSources =
      citedIndices.length > 0
        ? citedIndices.map((idx) => ({ idx, chunk: sources[idx - 1] })).filter((x) => x.chunk)
        : sources.map((chunk, i) => ({ idx: i + 1, chunk }));

    let bestOverlap = 0;
    let bestQuote = '';
    let bestTitle = '';
    let bestUrl = '';

    for (const cand of candidateSources) {
      const content = cand.chunk.content || '';
      const sentences = content
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 18);

      const pool = sentences.length > 0 ? sentences : [content];
      for (const sent of pool) {
        const sentTokens = tokenize(sent);
        if (claimTokens.size === 0) continue;
        let matches = 0;
        for (const tok of claimTokens) {
          if (sentTokens.has(tok)) matches++;
        }
        const ratio = matches / claimTokens.size;
        if (ratio > bestOverlap) {
          bestOverlap = ratio;
          bestQuote = sent.slice(0, 220);
          bestTitle = cand.chunk.metadata?.title || 'Source';
          bestUrl = cand.chunk.metadata?.url || '';
        }
      }
    }

    const overlap = Math.min(100, Math.round(bestOverlap * 100));
    const status: ClaimVerification['status'] =
      overlap >= 45 ? 'matched' : overlap >= 22 ? 'partial' : 'unmatched';

    claims.push({
      claim: plainClaim.slice(0, 220),
      citedIndices,
      status,
      overlap,
      matchedQuote: bestQuote || 'No overlapping passage was found in the retrieved text.',
      sourceTitle: bestTitle,
      sourceUrl: bestUrl,
    });
  }

  const matchedCount = claims.filter((c) => c.status === 'matched').length;
  const avgConfidence =
    claims.length > 0
      ? Math.round(
          claims.reduce((acc, c) => acc + c.overlap, 0) / claims.length,
        )
      : 0;

  return {
    overallScore: avgConfidence,
    matchedCount,
    totalClaims: claims.length,
    claims,
  };
};
