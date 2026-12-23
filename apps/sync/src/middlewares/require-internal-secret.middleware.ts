import { timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';

/** Only our own API may call the internal endpoints. It has already checked the user's role. */
export function requireInternalSecret(secret: string) {
  const expected = Buffer.from(secret);
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const given = Buffer.from(String(request.headers['x-internal-secret'] ?? ''));
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      return reply.status(401).send({ error: 'Unauthorized' });
    }
  };
}
