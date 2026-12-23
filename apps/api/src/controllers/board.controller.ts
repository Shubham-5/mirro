import { renameBoardSchema } from '@mirro/contracts';
import type { App, AppDependencies } from '../app';
import { boardParams, requireBoard } from '../middlewares/require-board.middleware';
import { requireLogin } from '../middlewares/require-login.middleware';
import { deleteBoard, getBoard, listBoards, renameBoard } from '../services/board.service';

export function boardController(app: App, deps: AppDependencies) {
  app.get('/api/boards', { preValidation: requireLogin(deps) }, async (request) => ({
    boards: await listBoards(deps, request.userId),
  }));

  app.get(
    '/api/boards/:boardId',
    { preValidation: requireBoard(deps, 'board:view'), schema: { params: boardParams } },
    async (request) => ({
      ...(await getBoard(deps, request.params.boardId)),
      role: request.boardRole,
    }),
  );

  app.patch(
    '/api/boards/:boardId',
    {
      preValidation: requireBoard(deps, 'board:edit'),
      schema: { params: boardParams, body: renameBoardSchema },
    },
    async (request, reply) => {
      await renameBoard(deps, request.params.boardId, request.body.title);
      return reply.status(204).send();
    },
  );

  app.delete(
    '/api/boards/:boardId',
    { preValidation: requireBoard(deps, 'board:manage'), schema: { params: boardParams } },
    async (request, reply) => {
      await deleteBoard(deps, request.params.boardId);
      return reply.status(204).send();
    },
  );
}
