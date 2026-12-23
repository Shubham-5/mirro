import { createDatabase } from '@mirro/db';
import { AI_QUEUE, createSyncClient } from '@mirro/server-kit';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import { createClaudeModel } from './ai/claude-model';
import { createFakeModel } from './ai/fake-model';
import { loadConfig } from './config';
import { startWorker } from './worker';

const config = loadConfig();
const log = pino();
const db = createDatabase(config.DATABASE_URL);
const redis = new Redis(config.REDIS_URL);
// BullMQ needs this setting on the connection it waits on.
const queueConnection = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });

const worker = startWorker({
  db,
  redis,
  queueConnection,
  queueName: AI_QUEUE,
  sync: createSyncClient(config.SYNC_INTERNAL_URLS, config.INTERNAL_SECRET),
  ai:
    config.AI_PROVIDER === 'fake'
      ? createFakeModel()
      : createClaudeModel(config.ANTHROPIC_API_KEY, config.AI_MODEL),
  log,
});
log.info({ provider: config.AI_PROVIDER }, 'Worker started');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    // Waits for running jobs to finish.
    await worker.close();
    await Promise.all([db.close(), redis.quit(), queueConnection.quit()]);
    process.exit(0);
  });
}
