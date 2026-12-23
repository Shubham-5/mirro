import type { AddressInfo } from 'node:net';
import { readObjects } from '@mirro/board-model';
import type { Role } from '@mirro/contracts';
import { createDatabase } from '@mirro/db';
import { createSyncClient, createTokenService } from '@mirro/server-kit';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import { pino } from 'pino';
import { buildApp } from '../../apps/api/src/app';
import { buildSyncServer } from '../../apps/sync/src/app';
import { createFakeModel } from '../../apps/worker/src/ai/fake-model';
import { startWorker } from '../../apps/worker/src/worker';
import { BoardConnection } from '../../apps/web/src/features/Board/session/boardConnection';
import type { ConnectionStatus } from '../../apps/web/src/features/Board/types';

const SECRET = 'integration-test-secret-0123456789abcdef';
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://mirro:mirro@localhost:5433/mirro';
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6380';

/** The real API and two real sync servers, sharing one Postgres and one Redis. */
export async function startEnvironment() {
  const tokens = createTokenService(SECRET);
  const startSync = async () => {
    const db = createDatabase(DATABASE_URL);
    const redis = new Redis(REDIS_URL);
    const server = await buildSyncServer({ db, redis, tokens, internalSecret: SECRET });
    await server.app.listen({ port: 0, host: '127.0.0.1' });
    const { port } = server.app.server.address() as AddressInfo;
    const stop = async () => {
      await server.close();
      await Promise.all([db.close(), redis.quit()]);
    };
    return { port, stop };
  };

  const syncServers = await Promise.all([startSync(), startSync()]);
  const db = createDatabase(DATABASE_URL);
  const redis = new Redis(REDIS_URL);
  const sync = createSyncClient(
    syncServers.map(({ port }) => `http://127.0.0.1:${port}`),
    SECRET,
  );
  // A queue of its own, so that a worker started with `npm run dev` does not take these jobs.
  const queueName = `ai-jobs-test-${crypto.randomUUID()}`;
  const aiQueue = new Queue(queueName, { connection: redis });
  const queueConnection = new Redis(REDIS_URL, { maxRetriesPerRequest: null });
  const ai = createFakeModel();
  const log = pino({ level: 'silent' });
  const worker = startWorker({ db, redis, sync, ai, log, queueName, queueConnection });
  const api = await buildApp({ db, redis, tokens, sync, aiQueue, evalHooks: true });

  return {
    api,
    db,
    redis,
    sync,
    ai,
    log,
    startSync,
    syncServers,
    async stop() {
      await api.close();
      await worker.close();
      await aiQueue.obliterate({ force: true });
      await aiQueue.close();
      await Promise.all(syncServers.map((server) => server.stop()));
      await Promise.all([db.close(), redis.quit(), queueConnection.quit()]);
    },
  };
}

export type Environment = Awaited<ReturnType<typeof startEnvironment>>;

export type Session = { boardId: string; tokens: Record<Role, string> };

export async function createSession({ api }: Environment): Promise<Session> {
  const body = (await api.inject({ method: 'POST', url: '/api/eval/session' })).json();
  return {
    boardId: body.board_id,
    tokens: {
      owner: body.owner_token,
      editor: body.editor_token,
      commenter: body.commenter_token,
      viewer: body.viewer_token,
    },
  };
}

export async function request(
  { api }: Environment,
  token: string,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  payload?: object,
) {
  const response = await api.inject({
    method,
    url,
    headers: { authorization: `Bearer ${token}` },
    ...(payload ? { payload } : {}),
  });
  return { status: response.statusCode, body: response.body ? response.json() : null };
}

/** What a browser tab holds, without the drawing. */
export function openTab(port: number, boardId: string, token: string, doc = new Y.Doc()) {
  const awareness = new Awareness(doc);
  awareness.setLocalState(null);
  const tab = {
    doc,
    awareness,
    status: 'connecting' as ConnectionStatus,
    role: null as Role | null,
    synced: false,
    /** How often this tab was told to load comments again. */
    commentNews: 0,
    aiNews: 0,
    objects: () => readObjects(doc),
    close: () => {
      connection.destroy();
      awareness.destroy();
    },
  };
  const connection = new BoardConnection({
    url: `ws://127.0.0.1:${port}/sync/${boardId}`,
    token,
    doc,
    awareness,
    onStatus: (status) => (tab.status = status),
    onRole: (role) => (tab.role = role),
    onSynced: () => (tab.synced = true),
    onCommentsChanged: () => tab.commentNews++,
    onAiJobsChanged: () => tab.aiNews++,
  });
  return tab;
}
