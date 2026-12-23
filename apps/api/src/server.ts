import { createDatabase } from '@mirro/db';
import { AI_QUEUE, createSyncClient, createTokenService } from '@mirro/server-kit';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { buildApp } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const db = createDatabase(config.DATABASE_URL);
const redis = new Redis(config.REDIS_URL);

const aiQueue = new Queue(AI_QUEUE, { connection: redis });

const app = await buildApp({
  db,
  redis,
  tokens: createTokenService(config.JWT_SECRET),
  aiQueue,
  sync: createSyncClient(config.SYNC_INTERNAL_URLS, config.INTERNAL_SECRET),
  evalHooks: config.EVAL_HOOKS,
  logger: true,
});

await app.listen({ port: config.API_PORT, host: '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await aiQueue.close();
    await Promise.all([db.close(), redis.quit()]);
    process.exit(0);
  });
}
