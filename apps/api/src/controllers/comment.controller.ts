import { createCommentSchema, resolveCommentsSchema } from '@mirro/contracts';
import { z } from 'zod';
import type { App, AppDependencies } from '../app';
import { boardParams, requireBoard } from '../middlewares/require-board.middleware';
import {
  createComment,
  deleteComment,
  listComments,
  listPeople,
  resolveComments,
} from '../services/comment.service';

export function commentController(app: App, deps: AppDependencies) {
  const canView = requireBoard(deps, 'board:view');
  const canComment = requireBoard(deps, 'board:comment');

  /** Everyone who can be mentioned. */
  app.get(
    '/api/boards/:boardId/people',
    { preValidation: canView, schema: { params: boardParams } },
    async (request) => ({ people: await listPeople(deps, request.params.boardId) }),
  );

  app.get(
    '/api/boards/:boardId/comments',
    { preValidation: canView, schema: { params: boardParams } },
    async (request) => ({ comments: await listComments(deps, request.params.boardId) }),
  );

  app.post(
    '/api/boards/:boardId/comments',
    { preValidation: canComment, schema: { params: boardParams, body: createCommentSchema } },
    async (request, reply) => {
      const { mentions, ...comment } = request.body;
      const { boardId } = request.params;
      const created = await createComment(
        deps,
        { ...comment, boardId, authorId: request.userId },
        mentions,
      );
      return reply.status(201).send(created);
    },
  );

  app.post(
    '/api/boards/:boardId/comments/resolve',
    { preValidation: canComment, schema: { params: boardParams, body: resolveCommentsSchema } },
    async (request, reply) => {
      await resolveComments(deps, request.params.boardId, request.body.objectId);
      return reply.status(204).send();
    },
  );

  app.delete(
    '/api/boards/:boardId/comments/:commentId',
    {
      preValidation: canComment,
      schema: { params: boardParams.extend({ commentId: z.uuid() }) },
    },
    async (request, reply) => {
      const { boardId, commentId } = request.params;
      const user = { id: request.userId, role: request.boardRole };
      await deleteComment(deps, boardId, commentId, user);
      return reply.status(204).send();
    },
  );
}
