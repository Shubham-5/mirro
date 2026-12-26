import { createBoardSchema, createWorkspaceSchema, setMemberSchema } from '@mirro/contracts';
import { z } from 'zod';
import type { App, AppDependencies } from '../app';
import { requireLogin } from '../middlewares/require-login.middleware';
import { createBoard, createWorkspace, listWorkspaces } from '../services/workspace.service';
import {
  deleteWorkspaceMember,
  listWorkspaceMembers,
  setWorkspaceMember,
} from '../services/workspace-member.service';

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

  app.get(
    '/api/workspaces/:workspaceId/members',
    { preValidation, schema: { params: workspaceParams } },
    async ({ params, userId }) => ({
      members: await listWorkspaceMembers(deps, params.workspaceId, userId),
    }),
  );

  app.put(
    '/api/workspaces/:workspaceId/members',
    { preValidation, schema: { params: workspaceParams, body: setMemberSchema } },
    async ({ params, body, userId }, reply) => {
      await setWorkspaceMember(deps, params.workspaceId, userId, body.email, body.role);
      return reply.status(204).send();
    },
  );

  app.delete(
    '/api/workspaces/:workspaceId/members/:memberId',
    { preValidation, schema: { params: workspaceParams.extend({ memberId: z.uuid() }) } },
    async ({ params, userId }, reply) => {
      await deleteWorkspaceMember(deps, params.workspaceId, userId, params.memberId);
      return reply.status(204).send();
    },
  );
}
