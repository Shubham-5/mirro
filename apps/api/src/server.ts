import { createDatabase } from '@mirro/db';
import { createTokenService } from '@mirro/server-kit';
import { Redis } from 'ioredis';
import { buildApp } from './app';
import { loadConfig } from './config';
import { createObjectService } from './services/object.service';

const config = loadConfig();
const db = createDatabase(config.DATABASE_URL);
const redis = new Redis(config.REDIS_URL);

const app = await buildApp({
  db,
  redis,
  tokens: createTokenService(config.JWT_SECRET),
  objects: createObjectService(config.SYNC_INTERNAL_URLS, config.INTERNAL_SECRET),
  evalHooks: config.EVAL_HOOKS,
  logger: true,
});

await app.listen({ port: config.API_PORT, host: '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await Promise.all([db.close(), redis.quit()]);
    process.exit(0);
  });
}
