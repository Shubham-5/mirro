import { readObjects, replaceObjects } from '@mirro/board-model';
import { findVersion, insertVersion, type Database } from '@mirro/db';
import type { FastifyInstance } from 'fastify';
import type { RoomRegistry } from '../rooms/room-registry';

type RestoreRoute = {
  Params: { boardId: string; versionId: string };
  Body: { userId: string };
};

export function versionController(app: FastifyInstance, db: Database, rooms: RoomRegistry) {
  app.post<RestoreRoute>('/versions/:versionId/restore', async (request, reply) => {
    const { boardId, versionId } = request.params;
    const version = await findVersion(db, boardId, versionId);
    if (!version) return reply.status(404).send({ error: 'Version not found' });

    return rooms.use(boardId, async (room) => {
      // Keep what is there now, so that a restore can be taken back as well.
      await insertVersion(db, boardId, {
        name: 'Before restoring',
        createdBy: request.body.userId,
        objects: readObjects(room.doc),
      });
      await room.edit((doc) => replaceObjects(doc, version.objects));
      return { restored: versionId };
    });
  });
}
