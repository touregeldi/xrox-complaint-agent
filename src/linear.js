import { LinearClient } from '@linear/sdk';

// Build the real adapter from an API key.
export function createLinearClient(apiKey, config) {
  return createLinearAdapter(new LinearClient({ apiKey }), config);
}

// createLinearAdapter takes any object with issues/createIssue/createComment (real SDK or a fake).
export function createLinearAdapter(sdk, config) {
  return {
    async listOpenIssues() {
      const res = await sdk.issues({
        first: config.dedupOpenIssueLimit,
        filter: { team: { id: { eq: config.linearTeamId } }, state: { type: { nin: ['completed', 'canceled'] } } },
        orderBy: 'updatedAt',
      });
      return res.nodes.map((n) => ({ id: n.id, identifier: n.identifier, title: n.title }));
    },
    // Known Phase 1 limitation: createIssue does two round-trips (create, then fetch
    // full issue for identifier/url). If the second call fails after the first
    // succeeds, triage retries and may create a duplicate issue; the findDuplicate
    // step before creation mitigates this on retry. Phase 2 can drop the second
    // round-trip (triage only needs issue.id).
    async createIssue({ teamId, title, description, labelIds }) {
      const payload = await sdk.createIssue({ teamId, title, description, labelIds });
      const issue = await payload.issue;
      if (!issue) throw new Error('Linear createIssue returned no issue');
      return { id: issue.id, identifier: issue.identifier, url: issue.url };
    },
    async addComment({ issueId, body }) {
      await sdk.createComment({ issueId, body });
    },
  };
}
