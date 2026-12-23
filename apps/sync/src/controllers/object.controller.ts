import { timingSafeEqual } from 'node:crypto';
import {
  createObject,
  deleteObjects,
  getObjects,
  readObject,
  readObjects,
  updateObject,
} from '@mirro/board-model';
import type { CreateObjectInput, PatchObjectInput } from '@mirro/contracts';
import type { FastifyInstance } from 'fastify';
import type { RoomRegistry } from '../rooms/room-registry';

type BoardRoute = { Params: { boardId: string } };
type ObjectRoute = { Params: { boardId: string; objectId: string } };

/**
 * Private endpoints for our own API, which has already checked the user's role and the input.
 * Edits made here go through the live document, so browsers see them immediately.
 */
export function objectController(app: FastifyInstance, rooms: RoomRegistry, secret: string) {
  const expected = Buffer.from(secret);

  app.register(
    async (internal) => {
      internal.addHook('onRequest', async (request, reply) => {
        const given = Buffer.from(String(request.headers['x-internal-secret'] ?? ''));
        if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
          return reply.status(401).send({ error: 'Unauthorized' });
        }
      });

      internal.get<BoardRoute>('/objects', (request) =>
        rooms.use(request.params.boardId, (room) => ({ objects: readObjects(room.doc) })),
      );

      internal.post<BoardRoute & { Body: CreateObjectInput }>('/objects', (request) =>
        rooms.use(request.params.boardId, async (room) => ({
          id: await room.edit((doc) => createObject(doc, request.body)),
        })),
      );

      internal.patch<ObjectRoute & { Body: PatchObjectInput }>(
        '/objects/:objectId',
        async (request, reply) => {
          const { boardId, objectId } = request.params;
          const updated = await rooms.use(boardId, (room) =>
            room.edit((doc) => {
              if (!updateObject(doc, objectId, request.body)) return null;
              return readObject(objectId, getObjects(doc).get(objectId)!);
            }),
          );
          return updated ?? reply.status(404).send({ error: 'Object not found' });
        },
      );

      internal.delete<ObjectRoute>('/objects/:objectId', async (request, reply) => {
        const { boardId, objectId } = request.params;
        const existed = await rooms.use(boardId, (room) =>
          room.edit((doc) => {
            const exists = getObjects(doc).has(objectId);
            deleteObjects(doc, [objectId]);
            return exists;
          }),
        );
        return existed ? { id: objectId } : reply.status(404).send({ error: 'Object not found' });
      });
    },
    { prefix: '/internal/boards/:boardId' },
  );
}
