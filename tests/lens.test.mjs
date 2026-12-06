import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLensSearchPrompt,
  detectCodeOrError,
  extractEntitiesFromText,
  LENS_LANGUAGES,
  readableTextOnRgb,
  rgbToHex,
  rgbToHsl,
  trySolveMathExpression,
} from '../src/lib/lens.ts';

test('Qknows Lens exposes 30+ languages with valid codes and speech tags', () => {
  assert.ok(LENS_LANGUAGES.length >= 30);
  const codes = new Set(LENS_LANGUAGES.map((l) => l.code));
  assert.equal(codes.size, LENS_LANGUAGES.length);
  for (const code of ['en', 'hi', 'es', 'fr', 'de', 'ja', 'ko', 'zh-CN', 'ar']) {
    assert.ok(codes.has(code), `missing language ${code}`);
  }
});

test('extractEntitiesFromText extracts URLs, emails, phones, prices, 17-char VINs, and ISBNs cleanly', () => {
  const sample = `
    Contact support@everestqai.com or visit https://qknow.everestqai.com/sectors.
    Call +1 (415) 555-0192. Price: $249.99.
    VIN: 5YJ3E1EA1PF000001  ISBN: 9780134685991
  `;
  const entities = extractEntitiesFromText(sample);
  const kinds = new Set(entities.map((e) => e.kind));
  assert.ok(kinds.has('url'));
  assert.ok(kinds.has('email'));
  assert.ok(kinds.has('phone'));
  assert.ok(kinds.has('price'));
  assert.ok(kinds.has('vin'));
  assert.ok(kinds.has('barcode'));

  const vin = entities.find((e) => e.kind === 'vin');
  assert.equal(vin.value, '5YJ3E1EA1PF000001');
  assert.match(vin.actionHref, /\/sectors\/automotive\?tool=vin-decoder&vin=5YJ3E1EA1PF000001/);
});

test('trySolveMathExpression safely solves OCR math expressions and ignores non-math prose', () => {
  const solved = trySolveMathExpression('Problem 1:\n245 × 18 + √144 = ?');
  assert.ok(solved);
  assert.equal(solved.result, '4422');

  const div = trySolveMathExpression('(100 ÷ 4) + 3^2 =');
  assert.ok(div);
  assert.equal(div.result, '34');

  assert.equal(trySolveMathExpression('Just a regular sentence with no equation.'), null);
});

test('detectCodeOrError identifies language and stack trace headlines', () => {
  const ts = detectCodeOrError(
    `import React from 'react';\nconst x = 1;\nTypeError: Cannot read properties of undefined (reading 'map')`,
  );
  assert.equal(ts.language, 'TypeScript / JavaScript');
  assert.equal(ts.hasError, true);
  assert.match(ts.errorHeadline, /TypeError/);

  const py = detectCodeOrError('Traceback (most recent call last):\nValueError: invalid literal');
  assert.equal(py.language, 'Python');
  assert.equal(py.hasError, true);
});

test('color helpers and buildLensSearchPrompt produce accurate design specs and prompts', () => {
  assert.equal(rgbToHex(13, 148, 136), '#0D9488');
  assert.equal(rgbToHsl(255, 0, 0), 'hsl(0, 100%, 50%)');
  assert.equal(readableTextOnRgb(13, 148, 136), '#ffffff');
  assert.equal(readableTextOnRgb(245, 245, 245), '#111111');

  const mathPrompt = buildLensSearchPrompt({ mode: 'math', extractedText: '2x + 5 = 15' });
  assert.match(mathPrompt, /step by step/i);

  const trPrompt = buildLensSearchPrompt({
    mode: 'translate',
    extractedText: 'Bonjour le monde',
    translatedText: 'Hello world',
    targetLang: 'en',
  });
  assert.match(trPrompt, /English/);
  assert.match(trPrompt, /Bonjour le monde/);
});
