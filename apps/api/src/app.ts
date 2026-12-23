import rateLimit from '@fastify/rate-limit';
import type { Database } from '@mirro/db';
import type { TokenService } from '@mirro/server-kit';
import Fastify from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Redis } from 'ioredis';
import { authController } from './controllers/auth.controller';
import { boardController } from './controllers/board.controller';
import { commentController } from './controllers/comment.controller';
import { evalController } from './controllers/eval.controller';
import { notificationController } from './controllers/notification.controller';
import { objectController } from './controllers/object.controller';
import { sharingController } from './controllers/sharing.controller';
import { versionController } from './controllers/version.controller';
import { workspaceController } from './controllers/workspace.controller';
import { registerErrorHandler } from './middlewares/error-handler.middleware';
import type { ObjectService } from './services/object.service';

export type AppDependencies = {
  db: Database;
  redis: Redis;
  tokens: TokenService;
  objects: ObjectService;
  evalHooks: boolean;
  logger?: boolean;
};

export async function buildApp(deps: AppDependencies) {
  const app = Fastify({
    logger: deps.logger ?? false,
    // Behind the reverse proxy, so rate limits see the visitor's address and not the proxy's.
    trustProxy: true,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);
  app.decorateRequest('userId', '');
  app.decorateRequest('boardRole', 'viewer');
  await app.register(rateLimit, { global: false });

  app.get('/api/health', async () => ({ status: 'ok' }));
  authController(app, deps);
  workspaceController(app, deps);
  boardController(app, deps);
  sharingController(app, deps);
  objectController(app, deps);
  versionController(app, deps);
  commentController(app, deps);
  notificationController(app, deps);
  if (deps.evalHooks) evalController(app, deps);

  return app;
}

export type App = Awaited<ReturnType<typeof buildApp>>;
