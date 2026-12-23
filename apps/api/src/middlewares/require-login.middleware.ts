import type { FastifyRequest } from 'fastify';
import type { AppDependencies } from '../app';
import { unauthorized } from '../errors/http-error';

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by requireLogin. */
    userId: string;
  }
}

export const requireLogin =
  ({ tokens }: Pick<AppDependencies, 'tokens'>) =>
  async (request: FastifyRequest) => {
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    const userId = scheme === 'Bearer' && token ? await tokens.verify(token) : null;
    if (!userId) throw unauthorized();
    request.userId = userId;
  };
