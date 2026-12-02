import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('the production Node runtime can read a web source for chat', () => {
  const result = spawnSync(process.execPath, ['--no-experimental-require-module', '-e', `
    const { JSDOM } = require('jsdom');
    const { Readability } = require('@mozilla/readability');
    const article = '<article><h1>Nepal</h1><p>Kathmandu is the capital of Nepal.</p></article>';
    const dom = new JSDOM(article, { url: 'https://example.org/nepal' });
    if (!new Readability(dom.window.document).parse()?.textContent.includes('Kathmandu')) process.exitCode = 1;
    dom.window.close();
  `], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});
