import type { FastifyError, FastifyInstance } from 'fastify';
import { HttpError } from '../errors/http-error';

/** The one place where errors become responses. Services simply throw. */
export function registerErrorHandler(app: Pick<FastifyInstance, 'setErrorHandler'>) {
  app.setErrorHandler<FastifyError>((error, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) request.log.error(error);
    // Unexpected errors may contain internals, so callers get a generic message.
    const isSafe = status < 500 || error instanceof HttpError;
    return reply.status(status).send({ error: isSafe ? error.message : 'Something went wrong' });
  });
}
