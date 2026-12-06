import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectMapQuery,
  getVerticalTabsForQuery,
} from '../src/lib/verticalIntent.ts';
import { classifySourceTrust } from '../src/lib/trustScore.ts';

test('detectMapQuery triggers ONLY for location, area, map, directions, and place queries — never for people, math, code, or stocks', () => {
  const yesCases = [
    ['map of Kathmandu', 'Kathmandu'],
    ['where is Mount Everest?', 'Mount Everest'],
    ['weather in Tokyo', 'Tokyo'],
    ['places to visit in Paris', 'Paris'],
    ['Nepal', 'Nepal'],
    ['Kathmandu geography', 'Kathmandu'],
  ];
  for (const [q, expected] of yesCases) {
    const res = detectMapQuery(q);
    assert.equal(res.isMapQuery, true, `expected map query for "${q}"`);
    assert.equal(res.placeQuery, expected);
  }

  const noCases = [
    'Balen Shah',
    'Who is Balen Shah?',
    'NVDA stock price and market cap',
    'Calculate 245 * 18 + sqrt(144)',
    'Python TypeError cannot read property',
    'What are the latest quantum computing breakthroughs?',
    'ibuprofen side effects and dosage',
  ];
  for (const q of noCases) {
    const res = detectMapQuery(q);
    assert.equal(res.isMapQuery, false, `did not expect map query for "${q}"`);
  }
});

test('getVerticalTabsForQuery exposes Google-style primaryTabs (Images, Videos, News, Short videos, Shopping) + moreTabs (Forums, Books, Web, conditional Maps)', () => {
  const person = getVerticalTabsForQuery('Balen Shah latest news');
  assert.equal(person.mapIntent.isMapQuery, false);
  assert.deepEqual(
    person.primaryTabs.map((t) => t.key),
    ['photos', 'videos', 'news', 'short-videos', 'shopping'],
  );
  assert.deepEqual(
    person.moreTabs.map((t) => t.key),
    ['forums', 'books', 'web'],
  );
  assert.ok(!person.tabs.some((t) => t.key === 'maps'));
  assert.ok(person.tabs.some((t) => t.key === 'news' && t.recommended));

  const place = getVerticalTabsForQuery('map of Kathmandu');
  assert.equal(place.mapIntent.isMapQuery, true);
  assert.ok(place.moreTabs.some((t) => t.key === 'maps' && t.recommended));

  const product = getVerticalTabsForQuery('best budget headphones review price');
  assert.ok(product.primaryTabs.some((t) => t.key === 'shopping' && t.recommended));
});

test('classifySourceTrust returns specific trust explanation reasons for verified and non-verified publishers', () => {
  const bbc = classifySourceTrust('https://www.bbc.com/news/world-asia-123');
  assert.match(bbc.reason, /bbc\.com is trusted for edited international news/i);

  const sec = classifySourceTrust('https://www.sec.gov/edgar/browse');
  assert.equal(sec.verified, true);
  assert.match(sec.reason, /Securities and Exchange Commission/i);

  const wiki = classifySourceTrust('https://en.wikipedia.org/wiki/Nepal');
  assert.equal(wiki.verified, false);
  assert.match(wiki.reason, /community-edited encyclopedia/i);
});
