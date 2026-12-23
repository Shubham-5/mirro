import { createDatabase } from '@mirro/db';
import { createTokenService } from '@mirro/server-kit';
import { Redis } from 'ioredis';
import { buildSyncServer } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const db = createDatabase(config.DATABASE_URL);
const redis = new Redis(config.REDIS_URL);

const server = await buildSyncServer({
  db,
  redis,
  tokens: createTokenService(config.JWT_SECRET),
  internalSecret: config.INTERNAL_SECRET,
  logger: true,
});

await server.app.listen({ port: config.SYNC_PORT, host: '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await server.close();
    await Promise.all([db.close(), redis.quit()]);
    process.exit(0);
  });
}
