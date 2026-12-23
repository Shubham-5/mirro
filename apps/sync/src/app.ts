import { MessageType } from '@mirro/contracts';
import type { Database } from '@mirro/db';
import { BoardEvent, type TokenService } from '@mirro/server-kit';
import Fastify from 'fastify';
import type { Redis } from 'ioredis';
import { attachWebSockets } from './connections/websocket-server';
import { changesController } from './controllers/changes.controller';
import { objectController } from './controllers/object.controller';
import { versionController } from './controllers/version.controller';
import { requireInternalSecret } from './middlewares/require-internal-secret.middleware';
import { RedisBus } from './rooms/redis-bus';
import { RoomRegistry } from './rooms/room-registry';

export type SyncDependencies = {
  db: Database;
  redis: Redis;
  tokens: TokenService;
  internalSecret: string;
  logger?: boolean;
};

export async function buildSyncServer(deps: SyncDependencies) {
  const app = Fastify({ logger: deps.logger ?? false });
  const bus = await RedisBus.connect(deps.redis, app.log);
  const rooms = new RoomRegistry(deps.db, bus, app.log);

  bus.onBoardEvent(BoardEvent.AccessChanged, (boardId) => rooms.refreshRoles(boardId));
  bus.onBoardEvent(BoardEvent.CommentsChanged, (boardId) =>
    rooms.announce(boardId, MessageType.CommentsChanged),
  );
  bus.onBoardEvent(BoardEvent.AiJobsChanged, (boardId) =>
    rooms.announce(boardId, MessageType.AiJobsChanged),
  );
  bus.onReconnected(() => rooms.catchUpAll());

  app.get('/health', async () => ({ status: 'ok' }));
  app.register(
    async (internal) => {
      internal.addHook('onRequest', requireInternalSecret(deps.internalSecret));
      objectController(internal, rooms);
      changesController(internal, rooms);
      versionController(internal, deps.db, rooms);
    },
    { prefix: '/internal/boards/:boardId' },
  );
  const sockets = attachWebSockets(app.server, deps, rooms, app.log);

  return {
    app,
    rooms,
    /** Order matters: stop taking edits, save what we have, then drop the shared connections. */
    async close() {
      sockets.close();
      await app.close();
      await rooms.closeAll();
      await bus.close();
    },
  };
}

export type SyncServer = Awaited<ReturnType<typeof buildSyncServer>>;
