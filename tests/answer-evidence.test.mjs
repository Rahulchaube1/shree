import test from 'node:test';
import assert from 'node:assert/strict';
import { checkQuotations, quotationLinks } from '../src/lib/answerEvidence.ts';

const source = { metadata: { url: 'https://example.org/report' }, content: '' };
const passage = 'The agency published the revised annual series in October.';
const cited = '“' + passage + '” [1]';
const read = async () => passage;

test('a request to quote a linked page uses its original HTTPS address', () => {
  const url = 'https://example.org/report_(October)';
  assert.deepEqual(
    quotationLinks('Quote [the report](' + url + ') and ' + url + '.'),
    [url],
  );
  assert.deepEqual(
    quotationLinks(
      'Quote file:///notes or https://name:pass@example.org/report',
    ),
    [],
  );
  assert.deepEqual(quotationLinks('Calculate 6 + 3. ' + url), []);
});

test('only a matching passage in the body of the cited original earns a quotation check', async () => {
  const facts = await checkQuotations(cited, [source], async () =>
    passage.replace('revised annual', 'revised\nannual'),
  );
  assert.equal(facts.length, 1);
  assert.equal(facts[0].statement, '“' + passage + '”');
  assert.equal(facts[0].receipt.label, 'Quotation verified');
  assert.equal(facts[0].receipt.sources[0].url, source.metadata.url);
  assert.ok(Number.isFinite(Date.parse(facts[0].receipt.checkedAt)));
  assert.deepEqual(
    await checkQuotations(
      cited,
      [{ ...source, content: passage }],
      async () => 'Different text.',
    ),
    [],
  );
  assert.deepEqual(
    await checkQuotations(
      cited.replace('published', 'did not publish'),
      [source],
      read,
    ),
    [],
  );
});

test('uncited text, code, internal reasoning, missing citations and unavailable pages get no check', async () => {
  for (const answer of [
    passage + ' [1]',
    '“' + passage + '”',
    cited.replace('[1]', '[8]'),
    '<think>' + cited + '</think>',
    '```js\n' + cited + '\n```',
    '`' + cited + '`',
    cited + '(https://example.org)',
  ]) {
    assert.deepEqual(await checkQuotations(answer, [source], read), []);
  }
  assert.deepEqual(
    await checkQuotations(cited, [source], async () => {
      throw new Error('timeout');
    }),
    [],
  );
  assert.deepEqual(
    await checkQuotations(
      cited,
      [{ ...source, metadata: { url: 'file:///report' } }],
      read,
    ),
    [],
  );
});

test('repeated quoted passages read a page once and keep one receipt', async () => {
  let reads = 0;
  const facts = await checkQuotations(
    [cited, cited].join('\n'),
    [source],
    async () => {
      reads++;
      return passage;
    },
  );
  assert.equal(facts.length, 1);
  assert.equal(reads, 1);
});
