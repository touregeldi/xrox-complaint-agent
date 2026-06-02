import Anthropic from '@anthropic-ai/sdk';
import { loadConfig } from './config.js';
import { createStore } from './store.js';
import { createProcessor } from './processor.js';
import { createLinearClient } from './linear.js';
import { classifyMessage } from './classifier.js';
import { findDuplicate } from './dedup.js';
import { triageMessage } from './triage.js';
import { normalizeMessage } from './normalize.js';
import { startWhatsapp } from './whatsapp.js';
import { logger, initSentry, reportError } from './logger.js';

async function main() {
  const config = loadConfig(process.env);
  initSentry(config.sentryDsn);

  const store = createStore(config.dbPath);
  const anthropic = new Anthropic({ apiKey: config.anthropicApiKey });
  const linear = createLinearClient(config.linearApiKey, config);

  const ctx = { store, anthropic, linear, config, classify: classifyMessage, findDuplicate };
  const processor = createProcessor((waId) => triageMessage(ctx, waId));

  // Recover any messages left mid-flight by a previous crash (processing -> pending).
  const recovered = store.resetProcessing();
  if (recovered) logger.info({ recovered }, 'reset stuck processing messages');

  // Startup sweep: re-enqueue anything left new/pending from a previous run.
  for (const row of store.getUnprocessed()) processor.enqueue(row.wa_id);

  await startWhatsapp({
    authDir: config.waAuthDir,
    onMessage: async (waMsg) => {
      const norm = normalizeMessage(waMsg, config.complaintsGroupJid);
      if (!norm) return;
      const isNew = store.insertMessage(norm);
      if (isNew) {
        logger.info({ waId: norm.waId }, 'captured complaint');
        processor.enqueue(norm.waId);
      }
    },
  });

  logger.info('xrox-complaint-agent running');
}

main().catch((err) => {
  reportError(err, { stage: 'startup' });
  process.exit(1);
});
