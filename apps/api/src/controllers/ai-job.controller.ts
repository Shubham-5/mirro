import { createAiJobSchema } from '@mirro/contracts';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { App, AppDependencies } from '../app';
import { AI_RATE_LIMIT } from '../constants/ai';
import { boardParams, requireBoard } from '../middlewares/require-board.middleware';
import { createAiJob, listAiJobs, undoAiJob } from '../services/ai-job.service';

const jobParams = boardParams.extend({ jobId: z.uuid() });

export function aiJobController(app: App, deps: AppDependencies) {
  const canEdit = requireBoard(deps, 'board:edit');

  app.get(
    '/api/boards/:boardId/ai-jobs',
    { preValidation: requireBoard(deps, 'board:view'), schema: { params: boardParams } },
    async (request) => ({ jobs: await listAiJobs(deps, request.params.boardId) }),
  );

  app.post(
    '/api/boards/:boardId/ai-jobs',
    {
      preValidation: canEdit,
      schema: { params: boardParams, body: createAiJobSchema },
      config: {
        rateLimit: {
          ...AI_RATE_LIMIT,
          // Runs after the login check, because it counts per user.
          hook: 'preHandler',
          keyGenerator: (request: FastifyRequest) => request.userId,
        },
      },
    },
    async (request, reply) => {
      const { params, userId, body } = request;
      return reply.status(202).send(await createAiJob(deps, params.boardId, userId, body));
    },
  );

  app.post(
    '/api/boards/:boardId/ai-jobs/:jobId/undo',
    { preValidation: canEdit, schema: { params: jobParams } },
    async (request, reply) => {
      await undoAiJob(deps, request.params.boardId, request.params.jobId);
      return reply.status(204).send();
    },
  );
}
