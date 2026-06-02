import makeWASocket, { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import { Boom } from '@hapi/boom';
import { logger, reportError } from './logger.js';

// onMessage(waMsg) is called for every incoming upsert event message.
export async function startWhatsapp({ authDir, onMessage }) {
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({ version, auth: state, printQRInTerminal: false });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      logger.info('Scan this QR with the complaints WhatsApp number:');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') logger.info('WhatsApp connected');
    if (connection === 'close') {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      logger.warn({ code, shouldReconnect }, 'WhatsApp connection closed');
      if (shouldReconnect) startWhatsapp({ authDir, onMessage }).catch((e) => reportError(e, { stage: 'reconnect' }));
    }
  });

  sock.ev.on('messages.upsert', async (event) => {
    if (event.type !== 'notify') return;
    for (const m of event.messages) {
      try {
        await onMessage(m);
      } catch (err) {
        reportError(err, { stage: 'onMessage', id: m?.key?.id });
      }
    }
  });

  return sock;
}
