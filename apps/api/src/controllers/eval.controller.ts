import type { App, AppDependencies } from '../app';
import { createEvalSession } from '../services/eval.service';

/** Test hook, registered only when EVAL_HOOKS is on. */
export function evalController(app: App, deps: AppDependencies) {
  app.post('/api/eval/session', async (_request, reply) =>
    reply.status(201).send(await createEvalSession(deps)),
  );
}
