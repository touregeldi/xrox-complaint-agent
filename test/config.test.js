import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';

const base = {
  COMPLAINTS_GROUP_JID: '123-456@g.us',
  ANTHROPIC_API_KEY: 'sk-ant',
  LINEAR_API_KEY: 'lin_key',
  LINEAR_TEAM_ID: 'team_1',
  LINEAR_BUG_LABEL_ID: 'label_bug',
  LINEAR_FEATURE_LABEL_ID: 'label_feat',
};

test('loadConfig returns typed config with defaults', () => {
  const cfg = loadConfig(base);
  assert.equal(cfg.complaintsGroupJid, '123-456@g.us');
  assert.equal(cfg.classifierModel, 'claude-haiku-4-5-20251001');
  assert.equal(cfg.dbPath, './data/agent.db');
  assert.equal(cfg.dedupOpenIssueLimit, 30);
  assert.equal(cfg.maxTriageAttempts, 3);
});

test('loadConfig respects overrides', () => {
  const cfg = loadConfig({ ...base, CLASSIFIER_MODEL: 'm', DEDUP_OPEN_ISSUE_LIMIT: '5' });
  assert.equal(cfg.classifierModel, 'm');
  assert.equal(cfg.dedupOpenIssueLimit, 5);
});

test('loadConfig throws listing all missing required vars', () => {
  assert.throws(() => loadConfig({}), /COMPLAINTS_GROUP_JID.*ANTHROPIC_API_KEY.*LINEAR_API_KEY/s);
});
