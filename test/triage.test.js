import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/store.js';
import { triageMessage } from '../src/triage.js';

function deps({ classify, listOpenIssues, findDuplicate, createIssue, addComment }) {
  const store = createStore(':memory:');
  const created = [];
  const comments = [];
  const linear = {
    listOpenIssues: listOpenIssues || (async () => []),
    createIssue: createIssue || (async (p) => { created.push(p); return { id: 'newiss', identifier: 'MAD-500', url: 'u' }; }),
    addComment: addComment || (async (c) => { comments.push(c); }),
  };
  const config = {
    classifierModel: 'm', linearTeamId: 'team_1',
    linearBugLabelId: 'L_bug', linearFeatureLabelId: 'L_feat',
    maxTriageAttempts: 3,
  };
  return {
    ctx: { store, anthropic: {}, linear, config, classify, findDuplicate: findDuplicate || (async () => null) },
    store, created, comments,
  };
}

const baseMsg = { waId: 'w1', groupJid: 'g@g.us', sender: 's', body: 'бот сломан', quotedBody: null, ts: 1717300000000 };

test('noise message is ignored, no issue filed', async () => {
  const { ctx, store, created } = deps({ classify: async () => ({ cls: 'noise', summary: 'привет', severity: null, botRef: null }) });
  store.insertMessage(baseMsg);
  await triageMessage(ctx, 'w1');
  assert.equal(store.getMessage('w1').status, 'ignored');
  assert.equal(created.length, 0);
});

test('bug with no duplicate files a new issue', async () => {
  const { ctx, store, created } = deps({
    classify: async () => ({ cls: 'bug', summary: 'Бот сломан', severity: 'high', botRef: '379' }),
  });
  store.insertMessage(baseMsg);
  await triageMessage(ctx, 'w1');
  const row = store.getMessage('w1');
  assert.equal(row.status, 'filed');
  assert.equal(row.linear_issue_id, 'newiss');
  assert.equal(created.length, 1);
  assert.deepEqual(created[0].labelIds, ['L_bug']);
});

test('bug with a duplicate comments on the existing issue, files nothing', async () => {
  const { ctx, store, created, comments } = deps({
    classify: async () => ({ cls: 'bug', summary: 'Бот сломан', severity: 'high', botRef: '379' }),
    listOpenIssues: async () => [{ id: 'iss_old', identifier: 'MAD-9', title: 'Бот сломан' }],
    findDuplicate: async () => 'iss_old',
  });
  store.insertMessage(baseMsg);
  await triageMessage(ctx, 'w1');
  const row = store.getMessage('w1');
  assert.equal(row.status, 'linked');
  assert.equal(row.dup_of_issue_id, 'iss_old');
  assert.equal(created.length, 0);
  assert.equal(comments.length, 1);
  assert.equal(comments[0].issueId, 'iss_old');
});

test('classifier failure parks message as pending and increments attempts', async () => {
  const { ctx, store } = deps({ classify: async () => { throw new Error('LLM down'); } });
  store.insertMessage(baseMsg);
  await triageMessage(ctx, 'w1');
  const row = store.getMessage('w1');
  assert.equal(row.status, 'pending');
  assert.equal(row.attempts, 1);
});

test('after maxTriageAttempts a failure becomes error', async () => {
  const { ctx, store } = deps({ classify: async () => { throw new Error('LLM down'); } });
  store.insertMessage(baseMsg);
  await triageMessage(ctx, 'w1'); // attempts -> 1, pending
  await triageMessage(ctx, 'w1'); // -> 2, pending
  await triageMessage(ctx, 'w1'); // -> 3, error
  assert.equal(store.getMessage('w1').status, 'error');
});

test('already-terminal message is skipped (idempotent re-run)', async () => {
  const { ctx, store, created } = deps({
    classify: async () => ({ cls: 'bug', summary: 'x', severity: 'low', botRef: null }),
  });
  store.insertMessage(baseMsg);
  await triageMessage(ctx, 'w1'); // files
  await triageMessage(ctx, 'w1'); // should no-op
  assert.equal(created.length, 1);
});
