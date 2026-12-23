import { loginSchema, registerSchema } from '@mirro/contracts';
import type { App, AppDependencies } from '../app';
import { LOGIN_RATE_LIMIT } from '../constants/auth';
import { requireLogin } from '../middlewares/require-login.middleware';
import { getProfile, login, register } from '../services/auth.service';

export function authController(app: App, deps: AppDependencies) {
  app.post(
    '/api/auth/register',
    { schema: { body: registerSchema }, config: { rateLimit: LOGIN_RATE_LIMIT } },
    async (request, reply) => reply.status(201).send(await register(deps, request.body)),
  );

  app.post(
    '/api/auth/login',
    { schema: { body: loginSchema }, config: { rateLimit: LOGIN_RATE_LIMIT } },
    async (request) => login(deps, request.body),
  );

  app.get('/api/auth/me', { preValidation: requireLogin(deps) }, async (request) =>
    getProfile(deps, request.userId),
  );
}
