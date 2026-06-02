import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProcessor } from '../src/processor.js';

test('processes enqueued items sequentially in order', async () => {
  const seen = [];
  let active = 0;
  let maxActive = 0;
  const proc = createProcessor(async (id) => {
    active++; maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 5));
    seen.push(id);
    active--;
  });
  proc.enqueue('a'); proc.enqueue('b'); proc.enqueue('c');
  await proc.onIdle();
  assert.deepEqual(seen, ['a', 'b', 'c']);
  assert.equal(maxActive, 1);
});

test('a throwing handler does not stop the queue', async () => {
  const seen = [];
  const proc = createProcessor(async (id) => {
    if (id === 'b') throw new Error('boom');
    seen.push(id);
  });
  proc.enqueue('a'); proc.enqueue('b'); proc.enqueue('c');
  await proc.onIdle();
  assert.deepEqual(seen, ['a', 'c']);
});
