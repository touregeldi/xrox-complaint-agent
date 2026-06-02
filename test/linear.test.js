import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLinearAdapter } from '../src/linear.js';

function fakeSdk() {
  return {
    created: null,
    commented: null,
    async issues(args) {
      this._issuesArgs = args;
      return {
        nodes: [
          { id: 'i1', identifier: 'MAD-1', title: 'A', description: 'da' },
          { id: 'i2', identifier: 'MAD-2', title: 'B', description: 'db' },
        ],
      };
    },
    async createIssue(input) {
      this.created = input;
      return { issue: Promise.resolve({ id: 'new1', identifier: 'MAD-3', url: 'http://x/MAD-3' }) };
    },
    async createComment(input) {
      this.commented = input;
      return { success: true };
    },
  };
}

const config = { linearTeamId: 'team_1', dedupOpenIssueLimit: 30 };

test('listOpenIssues maps nodes to {id, identifier, title}', async () => {
  const sdk = fakeSdk();
  const linear = createLinearAdapter(sdk, config);
  const issues = await linear.listOpenIssues();
  assert.deepEqual(issues, [
    { id: 'i1', identifier: 'MAD-1', title: 'A' },
    { id: 'i2', identifier: 'MAD-2', title: 'B' },
  ]);
});

test('createIssue forwards payload and returns the created issue', async () => {
  const sdk = fakeSdk();
  const linear = createLinearAdapter(sdk, config);
  const res = await linear.createIssue({ teamId: 'team_1', title: 'T', description: 'D', labelIds: ['L'] });
  assert.equal(sdk.created.title, 'T');
  assert.deepEqual(sdk.created.labelIds, ['L']);
  assert.equal(res.identifier, 'MAD-3');
});

test('addComment forwards issueId and body', async () => {
  const sdk = fakeSdk();
  const linear = createLinearAdapter(sdk, config);
  await linear.addComment({ issueId: 'i1', body: 'дубликат жалобы' });
  assert.equal(sdk.commented.issueId, 'i1');
  assert.match(sdk.commented.body, /дубликат/);
});
