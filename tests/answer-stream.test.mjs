import assert from 'node:assert/strict';
import test from 'node:test';
import { consumeAnswer } from '../src/lib/readLines.ts';

test('a reply survives split UTF-8 and JSON, CRLF, and a final line without a newline', async () => {
  const events = [
    { type: 'block', block: { id: 'one', type: 'text', data: 'Café 屋' } },
    {
      type: 'updateBlock',
      blockId: 'one',
      patch: [{ op: 'replace', path: '/data', value: 'Café 屋 ☕' }],
    },
    { type: 'messageEnd' },
  ];
  const bytes = new TextEncoder().encode(
    events.map((e) => JSON.stringify(e)).join('\r\n'),
  );
  const stream = new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 2)
        controller.enqueue(bytes.slice(i, i + 2));
      controller.close();
    },
  });
  const seen = [];
  await consumeAnswer(new Response(stream), async (event) => seen.push(event));
  assert.deepEqual(seen, events);
});
test('failed HTTP and truncated streams release the composer with an actionable reason', async () => {
  await assert.rejects(
    consumeAnswer(
      Response.json({ message: 'Please retry shortly.' }, { status: 429 }),
      async () => {},
    ),
    /Please retry shortly/,
  );
  await assert.rejects(
    consumeAnswer(
      new Response('{"type":"researchComplete"}\n'),
      async () => {},
    ),
    /interrupted/,
  );
  const received = [];
  await consumeAnswer(
    new Response('{"type":"error","data":"Choose another model"}\n'),
    async (event) => received.push(event),
  );
  assert.equal(received[0].data, 'Choose another model');
});
