import { can, type Action, type Role } from '@mirro/contracts';
import { findBoardRole } from '@mirro/db';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AppDependencies } from '../app';
import { forbidden, notFound } from '../errors/http-error';
import { requireLogin } from './require-login.middleware';

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by requireBoard. */
    boardRole: Role;
  }
}

export const boardParams = z.object({ boardId: z.uuid() });

/** For routes under /boards/:boardId. Checks login first, then the role on that board. */
export const requireBoard = (deps: Pick<AppDependencies, 'db' | 'tokens'>, action: Action) => {
  const login = requireLogin(deps);
  return async (request: FastifyRequest) => {
    await login(request);
    const params = boardParams.safeParse(request.params);
    const role = params.success
      ? await findBoardRole(deps.db, params.data.boardId, request.userId)
      : null;
    // People without access learn nothing, not even that the board exists.
    if (!role) throw notFound('Board');
    if (!can(role, action)) throw forbidden();
    request.boardRole = role;
  };
};
