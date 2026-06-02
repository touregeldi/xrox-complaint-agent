import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store.js';

function freshStore() {
  return createStore(':memory:');
}

const msg = {
  waId: 'wa1',
  groupJid: 'g@g.us',
  sender: '7700@s.whatsapp.net',
  body: 'bot is broken',
  quotedBody: null,
  ts: 1000,
};

test('insertMessage stores a new message and returns true', () => {
  const store = freshStore();
  assert.equal(store.insertMessage(msg), true);
  const row = store.getMessage('wa1');
  assert.equal(row.body, 'bot is broken');
  assert.equal(row.status, 'new');
});

test('insertMessage is idempotent — duplicate id returns false, no overwrite', () => {
  const store = freshStore();
  store.insertMessage(msg);
  assert.equal(store.insertMessage({ ...msg, body: 'changed' }), false);
  assert.equal(store.getMessage('wa1').body, 'bot is broken');
});

test('markFiled records class + issue id and sets status', () => {
  const store = freshStore();
  store.insertMessage(msg);
  store.markFiled('wa1', { cls: 'bug', summary: 's', severity: 'high', botRef: '379', linearIssueId: 'iss1' });
  const row = store.getMessage('wa1');
  assert.equal(row.status, 'filed');
  assert.equal(row.cls, 'bug');
  assert.equal(row.linear_issue_id, 'iss1');
});

test('markIgnored / markLinked / markPending / markError set status', () => {
  const store = freshStore();
  for (const id of ['a', 'b', 'c', 'd']) store.insertMessage({ ...msg, waId: id });
  store.markIgnored('a', { cls: 'noise', summary: 's' });
  store.markLinked('b', { cls: 'bug', summary: 's', severity: 'low', botRef: null, dupOfIssueId: 'iss9' });
  store.markPending('c', 'boom');
  store.markError('d', 'gave up');
  assert.equal(store.getMessage('a').status, 'ignored');
  assert.equal(store.getMessage('b').status, 'linked');
  assert.equal(store.getMessage('b').dup_of_issue_id, 'iss9');
  assert.equal(store.getMessage('c').status, 'pending');
  assert.equal(store.getMessage('d').status, 'error');
});

test('getUnprocessed returns new + pending, not terminal states', () => {
  const store = freshStore();
  for (const id of ['n', 'p', 'f']) store.insertMessage({ ...msg, waId: id });
  store.markPending('p', 'x');
  store.markFiled('f', { cls: 'bug', summary: 's', severity: 'low', botRef: null, linearIssueId: 'i' });
  const ids = store.getUnprocessed().map((r) => r.wa_id).sort();
  assert.deepEqual(ids, ['n', 'p']);
});

test('incrementAttempts increases the counter', () => {
  const store = freshStore();
  store.insertMessage(msg);
  assert.equal(store.incrementAttempts('wa1'), 1);
  assert.equal(store.incrementAttempts('wa1'), 2);
});

test('resetProcessing moves processing rows back to pending', () => {
  const store = freshStore();
  store.insertMessage(msg);
  store.markProcessing('wa1');
  assert.equal(store.getMessage('wa1').status, 'processing');
  const n = store.resetProcessing();
  assert.equal(n, 1);
  assert.equal(store.getMessage('wa1').status, 'pending');
});
