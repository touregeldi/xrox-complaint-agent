import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyMessage } from '../src/classifier.js';

function fakeAnthropic(textReturned) {
  return {
    calls: [],
    messages: {
      async create(params) {
        this._params = params;
        return { content: [{ type: 'text', text: textReturned }] };
      },
    },
  };
}

const opts = { model: 'haiku-test' };

test('parses a clean JSON classification', async () => {
  const a = fakeAnthropic('{"cls":"bug","summary":"Бот молчит","severity":"high","botRef":"379"}');
  const res = await classifyMessage(a, { body: 'бот не отвечает', quotedBody: null }, opts);
  assert.deepEqual(res, { cls: 'bug', summary: 'Бот молчит', severity: 'high', botRef: '379' });
});

test('parses JSON wrapped in a markdown code fence', async () => {
  const a = fakeAnthropic('```json\n{"cls":"noise","summary":"привет","severity":null,"botRef":null}\n```');
  const res = await classifyMessage(a, { body: 'привет всем', quotedBody: null }, opts);
  assert.equal(res.cls, 'noise');
});

test('an invalid class falls back to noise', async () => {
  const a = fakeAnthropic('{"cls":"banana","summary":"x","severity":null,"botRef":null}');
  const res = await classifyMessage(a, { body: 'x', quotedBody: null }, opts);
  assert.equal(res.cls, 'noise');
});

test('unparseable model output throws (so triage can retry)', async () => {
  const a = fakeAnthropic('not json at all');
  await assert.rejects(() => classifyMessage(a, { body: 'x', quotedBody: null }, opts), /parse/i);
});

test('sends the configured model and the message body in the prompt', async () => {
  const a = fakeAnthropic('{"cls":"question","summary":"q","severity":null,"botRef":null}');
  await classifyMessage(a, { body: 'как мне настроить бота?', quotedBody: null }, opts);
  assert.equal(a.messages._params.model, 'haiku-test');
  const sent = JSON.stringify(a.messages._params.messages);
  assert.match(sent, /как мне настроить бота/);
});
