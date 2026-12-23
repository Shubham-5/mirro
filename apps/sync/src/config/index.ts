import { commonEnv, parseEnv } from '@mirro/server-kit';
import { z } from 'zod';

export const loadConfig = () =>
  parseEnv(commonEnv.extend({ SYNC_PORT: z.coerce.number().default(4001) }));
