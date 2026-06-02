# xrox-complaint-agent

Watches one WhatsApp complaints group, triages each message
(`bug` / `feature` / `question` / `noise`), deduplicates against open Linear
issues, and files clean Linear issues (MAD team, Russian) for the actionable ones.

Phase 1 stops at filing issues. It performs **no production mutation**. Group text
is treated as untrusted data, never as instructions.

## Setup

1. `npm install`
2. `cp .env.example .env` and fill in:
   - `COMPLAINTS_GROUP_JID` — the group's jid (e.g. `1203...@g.us`). Log incoming
     messages once to discover it, or read it from a known message.
   - `ANTHROPIC_API_KEY`, `LINEAR_API_KEY`, `LINEAR_TEAM_ID`,
     `LINEAR_BUG_LABEL_ID`, `LINEAR_FEATURE_LABEL_ID`.
3. `npm start` and scan the QR with the dedicated complaints WhatsApp number
   (a number that is a member of the group). Auth persists under `WA_AUTH_DIR`.

## Run

```bash
npm start
```

Captured messages are logged to SQLite at `DB_PATH`. Status per message:
`new → processing → filed | linked | ignored | pending | error`.

## Test

```bash
npm test
```

## Finding the group jid

On first run, temporarily log every upsert in `src/index.js`'s `onMessage`
(`logger.info(waMsg.key)`), send a message in the group, copy the `remoteJid`
ending in `@g.us` into `COMPLAINTS_GROUP_JID`, then remove the log line.

## Known Phase 1 limitations

- If the second Linear API round-trip (fetch full issue after create) fails,
  a retry may create a duplicate issue; the dedup step mitigates this.
- A hard process kill (SIGKILL/OOM) mid-triage leaves a message in `processing`;
  it is automatically reset to `pending` and retried on next startup.
- Phase 2 (read-only investigation runner) is a separate plan and not included here.
