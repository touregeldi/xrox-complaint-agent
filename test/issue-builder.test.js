import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIssuePayload } from '../src/issue-builder.js';

const config = { linearTeamId: 'team_1', linearBugLabelId: 'L_bug', linearFeatureLabelId: 'L_feat' };
const message = {
  wa_id: 'wa1',
  sender: '7700@s.whatsapp.net',
  body: 'бот не отвечает клиентам с утра',
  quoted_body: null,
  ts: 1717300000000,
};

test('bug payload: team, bug label, RU title and source block', () => {
  const cls = { cls: 'bug', summary: 'Бот не отвечает клиентам', severity: 'high', botRef: '379' };
  const p = buildIssuePayload({ message, classification: cls, config });
  assert.equal(p.teamId, 'team_1');
  assert.deepEqual(p.labelIds, ['L_bug']);
  assert.equal(p.title, 'Бот не отвечает клиентам');
  assert.match(p.description, /бот не отвечает клиентам с утра/);
  assert.match(p.description, /7700/);
  assert.match(p.description, /379/);
});

test('feature payload uses the feature label', () => {
  const cls = { cls: 'feature', summary: 'Добавить экспорт в Excel', severity: 'low', botRef: null };
  const p = buildIssuePayload({ message, classification: cls, config });
  assert.deepEqual(p.labelIds, ['L_feat']);
});

test('title is truncated to 80 chars', () => {
  const cls = { cls: 'bug', summary: 'д'.repeat(200), severity: 'low', botRef: null };
  const p = buildIssuePayload({ message, classification: cls, config });
  assert.ok(p.title.length <= 80);
});
