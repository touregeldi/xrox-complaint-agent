import { buildIssuePayload } from './issue-builder.js';
import { reportError } from './logger.js';

const RETRYABLE_FROM = new Set(['new', 'pending']);

export async function triageMessage(ctx, waId) {
  const { store, anthropic, linear, config, classify, findDuplicate } = ctx;
  const msg = store.getMessage(waId);
  if (!msg || !RETRYABLE_FROM.has(msg.status)) return;

  store.markProcessing(waId);

  let classification;
  try {
    classification = await classify(anthropic, { body: msg.body, quotedBody: msg.quoted_body }, { model: config.classifierModel });
  } catch (err) {
    return handleFailure(ctx, waId, err);
  }

  if (classification.cls === 'question' || classification.cls === 'noise') {
    store.markIgnored(waId, { cls: classification.cls, summary: classification.summary });
    return;
  }

  try {
    const openIssues = await linear.listOpenIssues();
    const dupId = await findDuplicate(anthropic, classification, openIssues, { model: config.classifierModel });
    if (dupId) {
      // Untrusted group text is safe here: it is posted to Linear (rendered as a
      // blockquote), not sent back to an LLM. Do not reuse this body in a prompt.
      await linear.addComment({
        issueId: dupId,
        body: `Похожая жалоба из чата (WhatsApp id ${msg.wa_id}):\n\n> ${msg.body}`,
      });
      store.markLinked(waId, {
        cls: classification.cls, summary: classification.summary,
        severity: classification.severity, botRef: classification.botRef, dupOfIssueId: dupId,
      });
      return;
    }
    const payload = buildIssuePayload({ message: msg, classification, config });
    const issue = await linear.createIssue(payload);
    store.markFiled(waId, {
      cls: classification.cls, summary: classification.summary,
      severity: classification.severity, botRef: classification.botRef, linearIssueId: issue.id,
    });
  } catch (err) {
    return handleFailure(ctx, waId, err);
  }
}

function handleFailure(ctx, waId, err) {
  const { store, config } = ctx;
  reportError(err, { waId, stage: 'triage' });
  const attempts = store.incrementAttempts(waId);
  if (attempts >= config.maxTriageAttempts) {
    store.markError(waId, err.message);
  } else {
    store.markPending(waId, err.message);
  }
}
