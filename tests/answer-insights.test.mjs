import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(s, c, next) {
    if (
      c.parentURL?.includes('/src/lib/') &&
      /^\.\.?\/[\w/-]+$/.test(s)
    )
      return next(s + '.ts', c);
    return next(s, c);
  },
});

const {
  analyzeAnswer,
  citedBibtex,
  buildPrintableHtml,
  slugifyHeading,
} = await import('../src/lib/answerInsights.ts');
const { classifySourceTrust } = await import('../src/lib/trustScore.ts');

const sampleSources = [
  {
    content: 'Nvidia reported quarterly revenue of $35.1 billion, up 94% year-over-year.',
    metadata: {
      title: 'NVIDIA Corporation Form 10-Q Filing',
      url: 'https://www.sec.gov/Archives/edgar/data/1045810/000104581026000010/nvda.htm',
      publishedAt: '2026-11-20',
    },
  },
  {
    content: 'Quantum error correction reduced logical error rates below threshold on 105 qubits.',
    metadata: {
      title: 'Quantum Error Correction Below the Surface Code Threshold',
      url: 'https://www.nature.com/articles/s41586-026-00001-x',
      publishedAt: '2025-12-09',
    },
  },
  {
    content: 'Community discussion on GPU availability and inference costs.',
    metadata: {
      title: 'Local LLM inference thread',
      url: 'https://www.reddit.com/r/LocalLLaMA/comments/demo',
      publishedAt: '2026-10-01',
    },
  },
];

const sampleMarkdown = `
## Executive Summary

Nvidia reported quarterly revenue of **$35.1 billion**, marking a **94%** year-over-year jump driven by data center GPU demand [1].

## Technical & Research Context

Recent Nature findings also demonstrated quantum error correction across **105 qubits** with exponential error suppression [2].

### Risks and Supply Constraints

Community benchmarks note rising inference costs on older hardware [3].
`.trim();

test('analyzeAnswer extracts headings, quantitative metrics, citation coverage, verified primary counts, date span and relevant sector bridges', () => {
  const analysis = analyzeAnswer(
    'NVDA stock revenue growth and quantum GPU breakthroughs',
    sampleMarkdown,
    sampleSources,
  );

  assert.ok(analysis.wordCount >= 40);
  assert.equal(analysis.readingMinutes, 1);

  assert.deepEqual(
    analysis.headings.map((h) => [h.id, h.level]),
    [
      ['executive-summary', 2],
      ['technical-research-context', 2],
      ['risks-and-supply-constraints', 3],
    ],
  );

  const metricValues = analysis.keyMetrics.map((m) => m.value);
  assert.ok(metricValues.includes('$35.1 billion'));
  assert.ok(metricValues.includes('105 qubits'));

  assert.equal(analysis.sourceStats.total, 3);
  assert.equal(analysis.sourceStats.cited, 3);
  assert.equal(analysis.sourceStats.verifiedPrimary, 2); // sec.gov + nature.com, NOT reddit.com
  assert.equal(analysis.sourceStats.dateSpan, '2025–2026');
  assert.equal(analysis.citationCoverage, 100);

  const sectorSlugs = analysis.matchedSectors.map((s) => s.slug);
  assert.ok(sectorSlugs.includes('business'));
  assert.ok(sectorSlugs.includes('technology'));
});

test('citedBibtex and buildPrintableHtml produce safe, valid exports with escaped HTML', () => {
  const bib = citedBibtex(sampleMarkdown, sampleSources);
  assert.match(bib, /@misc\{secgov2026_1,/);
  assert.match(bib, /title = \{NVIDIA Corporation Form 10-Q Filing\}/);
  assert.match(bib, /@misc\{naturecom2025_2,/);

  const html = buildPrintableHtml(
    'Test <script>alert(1)</script> question',
    sampleMarkdown,
    sampleSources,
  );
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /<sup class="cite">\[1\]<\/sup>/);
  assert.match(html, /<h2>Sources \(3\)<\/h2>/);
  assert.equal(slugifyHeading('Risks & Supply [1]'), 'risks-supply');
});

test('classifySourceTrust grants verified true strictly to official and academic primary domains', () => {
  assert.equal(classifySourceTrust('https://api.fda.gov/drug/shortages.json').verified, true);
  assert.equal(classifySourceTrust('https://www.imf.org/external/datamapper').verified, true);
  assert.equal(classifySourceTrust('https://arxiv.org/abs/2612.00001').verified, true);
  assert.equal(classifySourceTrust('https://www.reuters.com/world/demo').verified, false);
  assert.equal(classifySourceTrust('https://www.reddit.com/r/tech').verified, false);
  assert.equal(classifySourceTrust('https://random-site.example.org/post').verified, false);
  assert.equal(classifySourceTrust('file_id://doc_123').verified, false);
});
