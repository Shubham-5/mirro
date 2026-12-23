import type { Redis } from 'ioredis';

/** Tells every sync server that roles on a board changed, so open connections are re-checked. */
export const ACCESS_CHANGED_CHANNEL = 'mirro:access-changed';

export async function publishAccessChanged(redis: Redis, boardId: string): Promise<void> {
  await redis.publish(ACCESS_CHANGED_CHANNEL, boardId);
}
