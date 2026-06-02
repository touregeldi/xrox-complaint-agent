import pino from 'pino';
import * as Sentry from '@sentry/node';

export const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

export function initSentry(dsn) {
  if (!dsn) return;
  Sentry.init({ dsn });
}

export function reportError(err, context = {}) {
  logger.error({ err, ...context }, err?.message || 'error');
  if (Sentry.getClient()) {
    Sentry.captureException(err, { extra: context });
  }
}
