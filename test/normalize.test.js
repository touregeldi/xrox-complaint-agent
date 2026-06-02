import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMessage } from '../src/normalize.js';

const groupJid = 'g123@g.us';

function waMsg({ fromMe = false, jid = groupJid, id = 'M1', participant = '7700@s.whatsapp.net', message = { conversation: 'привет' }, ts = 1717300000 } = {}) {
  return { key: { remoteJid: jid, fromMe, id, participant }, message, messageTimestamp: ts };
}

test('extracts a plain group text message', () => {
  const r = normalizeMessage(waMsg(), groupJid);
  assert.deepEqual(r, { waId: 'M1', groupJid, sender: '7700@s.whatsapp.net', body: 'привет', quotedBody: null, ts: 1717300000000 });
});

test('extracts extendedTextMessage and its quoted text', () => {
  const r = normalizeMessage(waMsg({
    message: { extendedTextMessage: { text: 'бот сломан', contextInfo: { quotedMessage: { conversation: 'это про бота 379' } } } },
  }), groupJid);
  assert.equal(r.body, 'бот сломан');
  assert.equal(r.quotedBody, 'это про бота 379');
});

test('returns null for own (fromMe) messages', () => {
  assert.equal(normalizeMessage(waMsg({ fromMe: true }), groupJid), null);
});

test('returns null for a different chat', () => {
  assert.equal(normalizeMessage(waMsg({ jid: 'other@g.us' }), groupJid), null);
});

test('returns null for non-text (e.g. image with no caption)', () => {
  assert.equal(normalizeMessage(waMsg({ message: { imageMessage: {} } }), groupJid), null);
});

test('returns null for empty/whitespace body', () => {
  assert.equal(normalizeMessage(waMsg({ message: { conversation: '   ' } }), groupJid), null);
});
