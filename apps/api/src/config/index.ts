import { commonEnv, parseEnv } from '@mirro/server-kit';
import { z } from 'zod';

export const loadConfig = () =>
  parseEnv(
    commonEnv.extend({
      API_PORT: z.coerce.number().default(4000),
      SYNC_INTERNAL_URLS: z
        .string()
        .transform((value) => value.split(',').map((url) => url.trim()))
        .pipe(z.array(z.url()).min(1)),
      EVAL_HOOKS: z.stringbool().default(false),
    }),
  );
