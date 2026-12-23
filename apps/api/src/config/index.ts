import { commonEnv, parseEnv, syncInternalUrls } from '@mirro/server-kit';
import { z } from 'zod';

export const loadConfig = () =>
  parseEnv(
    commonEnv.extend({
      API_PORT: z.coerce.number().default(4000),
      SYNC_INTERNAL_URLS: syncInternalUrls,
      EVAL_HOOKS: z.stringbool().default(false),
    }),
  );
