import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS messages (
  wa_id TEXT PRIMARY KEY,
  group_jid TEXT NOT NULL,
  sender TEXT,
  body TEXT,
  quoted_body TEXT,
  ts INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  cls TEXT,
  summary TEXT,
  severity TEXT,
  bot_ref TEXT,
  linear_issue_id TEXT,
  dup_of_issue_id TEXT,
  error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
`;

export function createStore(dbPath) {
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(SCHEMA);

  const now = () => Date.now();

  const insert = db.prepare(`
    INSERT OR IGNORE INTO messages (wa_id, group_jid, sender, body, quoted_body, ts, status, created_at, updated_at)
    VALUES (@waId, @groupJid, @sender, @body, @quotedBody, @ts, 'new', @now, @now)
  `);
  const get = db.prepare('SELECT * FROM messages WHERE wa_id = ?');
  const unprocessed = db.prepare("SELECT * FROM messages WHERE status IN ('new', 'pending') ORDER BY ts ASC");
  const setStatus = db.prepare(`
    UPDATE messages SET status=@status, cls=@cls, summary=@summary, severity=@severity,
      bot_ref=@botRef, linear_issue_id=@linearIssueId, dup_of_issue_id=@dupOfIssueId,
      error=@error, updated_at=@now
    WHERE wa_id=@waId
  `);
  const bumpAttempts = db.prepare('UPDATE messages SET attempts = attempts + 1, updated_at=@now WHERE wa_id=@waId');
  const resetProcessingStmt = db.prepare("UPDATE messages SET status='pending', updated_at=@now WHERE status='processing'");

  function update(waId, fields) {
    const cur = get.get(waId);
    setStatus.run({
      waId,
      status: fields.status,
      cls: fields.cls ?? cur.cls ?? null,
      summary: fields.summary ?? cur.summary ?? null,
      severity: fields.severity ?? cur.severity ?? null,
      botRef: fields.botRef ?? cur.bot_ref ?? null,
      linearIssueId: fields.linearIssueId ?? cur.linear_issue_id ?? null,
      dupOfIssueId: fields.dupOfIssueId ?? cur.dup_of_issue_id ?? null,
      error: fields.error ?? null,
      now: now(),
    });
  }

  return {
    insertMessage(m) {
      const res = insert.run({ ...m, quotedBody: m.quotedBody ?? null, now: now() });
      return res.changes === 1;
    },
    getMessage(waId) {
      return get.get(waId);
    },
    getUnprocessed() {
      return unprocessed.all();
    },
    resetProcessing() {
      return resetProcessingStmt.run({ now: now() }).changes;
    },
    markProcessing(waId) {
      update(waId, { status: 'processing' });
    },
    markFiled(waId, { cls, summary, severity, botRef, linearIssueId }) {
      update(waId, { status: 'filed', cls, summary, severity, botRef, linearIssueId });
    },
    markLinked(waId, { cls, summary, severity, botRef, dupOfIssueId }) {
      update(waId, { status: 'linked', cls, summary, severity, botRef, dupOfIssueId });
    },
    markIgnored(waId, { cls, summary }) {
      update(waId, { status: 'ignored', cls, summary });
    },
    markPending(waId, error) {
      update(waId, { status: 'pending', error });
    },
    markError(waId, error) {
      update(waId, { status: 'error', error });
    },
    incrementAttempts(waId) {
      bumpAttempts.run({ waId, now: now() });
      return get.get(waId).attempts;
    },
  };
}
