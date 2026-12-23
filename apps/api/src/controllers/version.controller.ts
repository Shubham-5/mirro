import { createVersionSchema } from '@mirro/contracts';
import { z } from 'zod';
import type { App, AppDependencies } from '../app';
import { boardParams, requireBoard } from '../middlewares/require-board.middleware';
import {
  createVersion,
  getVersion,
  listVersions,
  restoreVersion,
} from '../services/version.service';

const versionParams = boardParams.extend({ versionId: z.uuid() });

export function versionController(app: App, deps: AppDependencies) {
  const canView = requireBoard(deps, 'board:view');
  const canEdit = requireBoard(deps, 'board:edit');

  app.get(
    '/api/boards/:boardId/versions',
    { preValidation: canView, schema: { params: boardParams } },
    async (request) => ({ versions: await listVersions(deps, request.params.boardId) }),
  );

  app.get(
    '/api/boards/:boardId/versions/:versionId',
    { preValidation: canView, schema: { params: versionParams } },
    async (request) => getVersion(deps, request.params.boardId, request.params.versionId),
  );

  app.post(
    '/api/boards/:boardId/versions',
    { preValidation: canEdit, schema: { params: boardParams, body: createVersionSchema } },
    async (request, reply) => {
      const { params, body, userId } = request;
      return reply.status(201).send(await createVersion(deps, params.boardId, body.name, userId));
    },
  );

  app.post(
    '/api/boards/:boardId/versions/:versionId/restore',
    { preValidation: canEdit, schema: { params: versionParams } },
    async (request) =>
      restoreVersion(deps, request.params.boardId, request.params.versionId, request.userId),
  );
}
