function extractText(message) {
  if (!message) return { body: null, quotedBody: null };
  if (typeof message.conversation === 'string') {
    return { body: message.conversation, quotedBody: null };
  }
  const ext = message.extendedTextMessage;
  if (ext && typeof ext.text === 'string') {
    const quoted = ext.contextInfo?.quotedMessage;
    const quotedBody = quoted?.conversation || quoted?.extendedTextMessage?.text || null;
    return { body: ext.text, quotedBody };
  }
  return { body: null, quotedBody: null };
}

export function normalizeMessage(waMsg, groupJid) {
  const key = waMsg?.key;
  if (!key || key.fromMe) return null;
  if (key.remoteJid !== groupJid) return null;

  const { body, quotedBody } = extractText(waMsg.message);
  if (!body || !body.trim()) return null;

  const tsSec = Number(waMsg.messageTimestamp) || 0;
  return {
    waId: key.id,
    groupJid,
    sender: key.participant || key.remoteJid,
    body,
    quotedBody,
    ts: tsSec * 1000,
  };
}
