import { createObjectSchema, patchObjectSchema } from '@mirro/contracts';
import { z } from 'zod';
import type { App, AppDependencies } from '../app';
import { boardParams, requireBoard } from '../middlewares/require-board.middleware';

const objectParams = boardParams.extend({ objectId: z.string().min(1).max(64) });

export function objectController(app: App, deps: AppDependencies) {
  const { sync } = deps;
  const canEdit = requireBoard(deps, 'board:edit');

  app.get(
    '/api/boards/:boardId/objects',
    { preValidation: requireBoard(deps, 'board:view'), schema: { params: boardParams } },
    async (request) => sync.listObjects(request.params.boardId),
  );

  app.post(
    '/api/boards/:boardId/objects',
    { preValidation: canEdit, schema: { params: boardParams, body: createObjectSchema } },
    async (request, reply) =>
      reply.status(201).send(await sync.createObject(request.params.boardId, request.body)),
  );

  app.patch(
    '/api/boards/:boardId/objects/:objectId',
    { preValidation: canEdit, schema: { params: objectParams, body: patchObjectSchema } },
    async (request) =>
      sync.updateObject(request.params.boardId, request.params.objectId, request.body),
  );

  app.delete(
    '/api/boards/:boardId/objects/:objectId',
    { preValidation: canEdit, schema: { params: objectParams } },
    async (request) => sync.deleteObject(request.params.boardId, request.params.objectId),
  );
}
