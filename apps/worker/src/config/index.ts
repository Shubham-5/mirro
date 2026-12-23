import { commonEnv, parseEnv, syncInternalUrls } from '@mirro/server-kit';
import { z } from 'zod';

const workerEnv = commonEnv
  .omit({ JWT_SECRET: true })
  .extend({
    SYNC_INTERNAL_URLS: syncInternalUrls,
    /** `fake` answers with sample content: free, for development and automated tests. */
    AI_PROVIDER: z.enum(['claude', 'fake']).default('claude'),
    AI_MODEL: z.string().default('claude-opus-5-6'),
    ANTHROPIC_API_KEY: z.string().default(''),
  })
  .refine((env) => env.AI_PROVIDER === 'fake' || env.ANTHROPIC_API_KEY !== '', {
    path: ['ANTHROPIC_API_KEY'],
    message: 'Needed unless AI_PROVIDER is fake',
  });

export const loadConfig = () => parseEnv(workerEnv);
