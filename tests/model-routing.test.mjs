import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canChat,
  freeAutoOrder,
  isHostedFree,
  routeNotice,
  streamModelChoices,
} from '../src/lib/models/catalog/routing.ts';

test('automatic free routing requires zero prices, supported chat and a known provider', () => {
  for (const model of freeAutoOrder) {
    assert.ok(isHostedFree('gateway', model, 'Free', 'chat'));
    assert.equal(isHostedFree('gateway', model, 'Paid', 'chat'), false);
    assert.equal(isHostedFree('gateway', model, 'Free', 'embedding'), false);
    assert.equal(isHostedFree('another-service', model, 'Free', 'chat'), false);
  }
  for (const model of ['scaledown/toolcall', 'stealth/glyph-cluster']) {
    assert.equal(isHostedFree('gateway', model, 'Free', 'chat'), false);
    assert.equal(canChat('gateway', model, 'chat'), false);
  }
});

test('contributor terms are visible and this endpoint is always opt-in', () => {
  assert.ok(
    isHostedFree('gateway', 'reflection/beam-contributor', 'Free', 'chat'),
  );
  assert.match(
    routeNotice('gateway', 'reflection/beam-contributor'),
    /prompts/,
  );
  assert.equal(freeAutoOrder.includes('reflection/beam-contributor'), false);
});

test('automatic chat recovers before output and never splices together two partial replies', async () => {
  const calls = [];
  async function* failThenAnswer(id) {
    calls.push(id);
    if (id === 'first') throw new Error('rate limit');
    yield 'Kathmandu';
  }
  assert.deepEqual(
    await Array.fromAsync(
      streamModelChoices(['first', 'second'], failThenAnswer),
    ),
    ['Kathmandu'],
  );
  assert.deepEqual(calls, ['first', 'second']);
  const attempts = [];
  const chunks = [];
  async function* interrupted(id) {
    attempts.push(id);
    yield 'Hel';
    throw new Error('stream interrupted');
  }
  await assert.rejects(async () => {
    for await (const part of streamModelChoices(
      ['first', 'second'],
      interrupted,
    ))
      chunks.push(part);
  }, /stream interrupted/);
  assert.deepEqual(chunks, ['Hel']);
  assert.deepEqual(attempts, ['first']);
});

test('batch model IDs remain in the directory and cannot be selected for live chat', () => {
  assert.equal(canChat('gateway', 'openai/gpt-5-nano-batch', 'chat'), false);
  assert.match(routeNotice('gateway', 'openai/gpt-5-nano-batch'), /Batch/);
});
