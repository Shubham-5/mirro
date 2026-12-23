import { createBoardSchema, createWorkspaceSchema } from '@mirro/contracts';
import { z } from 'zod';
import type { App, AppDependencies } from '../app';
import { requireLogin } from '../middlewares/require-login.middleware';
import { createBoard, createWorkspace, listWorkspaces } from '../services/workspace.service';

const workspaceParams = z.object({ workspaceId: z.uuid() });

export function workspaceController(app: App, deps: AppDependencies) {
  const preValidation = requireLogin(deps);

  app.get('/api/workspaces', { preValidation }, async (request) => ({
    workspaces: await listWorkspaces(deps, request.userId),
  }));

  app.post(
    '/api/workspaces',
    { preValidation, schema: { body: createWorkspaceSchema } },
    async (request, reply) =>
      reply.status(201).send(await createWorkspace(deps, request.body.name, request.userId)),
  );

  app.post(
    '/api/workspaces/:workspaceId/boards',
    { preValidation, schema: { params: workspaceParams, body: createBoardSchema } },
    async (request, reply) => {
      const { params, body, userId } = request;
      const board = await createBoard(deps, params.workspaceId, body.title, userId);
      return reply.status(201).send(board);
    },
  );
}
