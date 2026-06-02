const REQUIRED = [
  'COMPLAINTS_GROUP_JID',
  'ANTHROPIC_API_KEY',
  'LINEAR_API_KEY',
  'LINEAR_TEAM_ID',
  'LINEAR_BUG_LABEL_ID',
  'LINEAR_FEATURE_LABEL_ID',
];

export function loadConfig(env = process.env) {
  const missing = REQUIRED.filter((k) => !env[k]);
  if (missing.length) {
    throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  }
  return {
    complaintsGroupJid: env.COMPLAINTS_GROUP_JID,
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    classifierModel: env.CLASSIFIER_MODEL || 'claude-haiku-4-5-20251001',
    linearApiKey: env.LINEAR_API_KEY,
    linearTeamId: env.LINEAR_TEAM_ID,
    linearBugLabelId: env.LINEAR_BUG_LABEL_ID,
    linearFeatureLabelId: env.LINEAR_FEATURE_LABEL_ID,
    dbPath: env.DB_PATH || './data/agent.db',
    waAuthDir: env.WA_AUTH_DIR || './auth',
    dedupOpenIssueLimit: Number(env.DEDUP_OPEN_ISSUE_LIMIT || 30),
    maxTriageAttempts: Number(env.MAX_TRIAGE_ATTEMPTS || 3),
    sentryDsn: env.SENTRY_DSN || '',
  };
}
