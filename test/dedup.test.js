import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDuplicate } from '../src/dedup.js';

function fakeAnthropic(textReturned) {
  return {
    messages: {
      async create(params) {
        this._params = params;
        return { content: [{ type: 'text', text: textReturned }] };
      },
    },
  };
}

const openIssues = [
  { id: 'iss_1', identifier: 'MAD-101', title: 'Бот 379 не отвечает' },
  { id: 'iss_2', identifier: 'MAD-102', title: 'Добавить экспорт в Excel' },
];
const opts = { model: 'haiku-test' };

test('returns the matching issue id when model names an identifier', async () => {
  const a = fakeAnthropic('{"duplicateOf":"MAD-101"}');
  const id = await findDuplicate(a, { summary: 'Бот 379 молчит' }, openIssues, opts);
  assert.equal(id, 'iss_1');
});

test('returns null when model says NONE', async () => {
  const a = fakeAnthropic('{"duplicateOf":"NONE"}');
  const id = await findDuplicate(a, { summary: 'Совсем другая проблема' }, openIssues, opts);
  assert.equal(id, null);
});

test('returns null when the named identifier is not in the list', async () => {
  const a = fakeAnthropic('{"duplicateOf":"MAD-999"}');
  const id = await findDuplicate(a, { summary: 'x' }, openIssues, opts);
  assert.equal(id, null);
});

test('with no open issues, skips the model call and returns null', async () => {
  let called = false;
  const a = { messages: { async create() { called = true; return { content: [] }; } } };
  const id = await findDuplicate(a, { summary: 'x' }, [], opts);
  assert.equal(id, null);
  assert.equal(called, false);
});
