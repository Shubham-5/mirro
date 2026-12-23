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

/** Edits made here go through the live document, so browsers see them immediately. */
export function objectController(app: FastifyInstance, rooms: RoomRegistry) {
  app.get<BoardRoute>('/objects', (request) =>
    rooms.use(request.params.boardId, (room) => ({ objects: readObjects(room.doc) })),
  );

  app.post<BoardRoute & { Body: CreateObjectInput }>('/objects', (request) =>
    rooms.use(request.params.boardId, async (room) => ({
      id: await room.edit((doc) => createObject(doc, request.body)),
    })),
  );

  app.patch<ObjectRoute & { Body: PatchObjectInput }>(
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

  app.delete<ObjectRoute>('/objects/:objectId', async (request, reply) => {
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
}
