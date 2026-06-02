import { reportError } from './logger.js';

export function createProcessor(handler) {
  const queue = [];
  let running = false;
  let idleResolvers = [];

  async function drain() {
    if (running) return;
    running = true;
    while (queue.length) {
      const id = queue.shift();
      try {
        await handler(id);
      } catch (err) {
        reportError(err, { waId: id, stage: 'processor' });
      }
    }
    running = false;
    idleResolvers.forEach((r) => r());
    idleResolvers = [];
  }

  return {
    enqueue(id) {
      queue.push(id);
      drain();
    },
    onIdle() {
      if (!running && queue.length === 0) return Promise.resolve();
      return new Promise((r) => idleResolvers.push(r));
    },
  };
}
