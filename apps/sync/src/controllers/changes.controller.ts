import { applyChanges, undoChanges } from '@mirro/board-model';
import type { AppliedChange, BoardChanges } from '@mirro/contracts';
import type { FastifyInstance } from 'fastify';
import type { RoomRegistry } from '../rooms/room-registry';

type BoardRoute = { Params: { boardId: string } };

/** Several edits at once, for AI results. */
export function changesController(app: FastifyInstance, rooms: RoomRegistry) {
  app.post<BoardRoute & { Body: BoardChanges }>('/changes', (request) =>
    rooms.use(request.params.boardId, async (room) => ({
      applied: await room.edit((doc) => applyChanges(doc, request.body)),
    })),
  );

  app.post<BoardRoute & { Body: { applied: AppliedChange[] } }>('/changes/undo', (request) =>
    rooms.use(request.params.boardId, async (room) => {
      await room.edit((doc) => undoChanges(doc, request.body.applied));
      return { undone: true };
    }),
  );
}
