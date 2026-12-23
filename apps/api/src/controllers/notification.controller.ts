import { markNotificationsReadSchema } from '@mirro/contracts';
import type { App, AppDependencies } from '../app';
import { requireLogin } from '../middlewares/require-login.middleware';
import { listNotifications, readNotifications } from '../services/notification.service';

export function notificationController(app: App, deps: AppDependencies) {
  const loggedIn = requireLogin(deps);

  app.get('/api/notifications', { preValidation: loggedIn }, async (request) => ({
    notifications: await listNotifications(deps, request.userId),
  }));

  app.post(
    '/api/notifications/read',
    { preValidation: loggedIn, schema: { body: markNotificationsReadSchema } },
    async (request, reply) => {
      await readNotifications(deps, request.userId, request.body.ids);
      return reply.status(204).send();
    },
  );
}
