import { createShareLinkSchema, setMemberSchema } from '@mirro/contracts';
import { z } from 'zod';
import type { App, AppDependencies } from '../app';
import { boardParams, requireBoard } from '../middlewares/require-board.middleware';
import { requireLogin } from '../middlewares/require-login.middleware';
import {
  acceptShareLink,
  createShareLink,
  deleteShareLink,
  listMembers,
  listShareLinks,
  removeMember,
  setMember,
} from '../services/sharing.service';

export function sharingController(app: App, deps: AppDependencies) {
  const ownerOnly = requireBoard(deps, 'board:manage');

  app.get(
    '/api/boards/:boardId/share-links',
    { preValidation: ownerOnly, schema: { params: boardParams } },
    async (request) => ({ links: await listShareLinks(deps, request.params.boardId) }),
  );

  app.post(
    '/api/boards/:boardId/share-links',
    { preValidation: ownerOnly, schema: { params: boardParams, body: createShareLinkSchema } },
    async (request, reply) => {
      const link = await createShareLink(deps, request.params.boardId, request.body.role);
      return reply.status(201).send(link);
    },
  );

  app.delete(
    '/api/boards/:boardId/share-links/:linkId',
    { preValidation: ownerOnly, schema: { params: boardParams.extend({ linkId: z.uuid() }) } },
    async (request, reply) => {
      await deleteShareLink(deps, request.params.boardId, request.params.linkId);
      return reply.status(204).send();
    },
  );

  app.post(
    '/api/share/:token/accept',
    {
      preValidation: requireLogin(deps),
      schema: { params: z.object({ token: z.string().max(100) }) },
    },
    async (request) => acceptShareLink(deps, request.params.token, request.userId),
  );

  app.get(
    '/api/boards/:boardId/members',
    { preValidation: requireBoard(deps, 'board:view'), schema: { params: boardParams } },
    async (request) => ({ members: await listMembers(deps, request.params.boardId) }),
  );

  app.put(
    '/api/boards/:boardId/members',
    { preValidation: ownerOnly, schema: { params: boardParams, body: setMemberSchema } },
    async (request, reply) => {
      await setMember(deps, request.params.boardId, request.body.email, request.body.role);
      return reply.status(204).send();
    },
  );

  app.delete(
    '/api/boards/:boardId/members/:userId',
    { preValidation: ownerOnly, schema: { params: boardParams.extend({ userId: z.uuid() }) } },
    async (request, reply) => {
      await removeMember(deps, request.params.boardId, request.params.userId);
      return reply.status(204).send();
    },
  );
}
