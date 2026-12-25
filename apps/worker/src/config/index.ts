import { commonEnv, parseEnv, syncInternalUrls } from '@mirro/server-kit';
import { z } from 'zod';

/** `NAME=` in an .env file means the same as leaving it out. */
const optionalText = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const workerEnv = commonEnv.omit({ JWT_SECRET: true }).extend({
  SYNC_INTERNAL_URLS: syncInternalUrls,
  /** `fake` answers with sample content: free, for development and automated tests. */
  AI_PROVIDER: z.enum(['openai-compatible', 'claude', 'fake']),
  AI_BASE_URL: optionalText,
  AI_API_KEY: optionalText,
  AI_MODEL: optionalText,
  ANTHROPIC_API_KEY: optionalText,
});

export const loadConfig = () => parseEnv(workerEnv);
export type WorkerConfig = ReturnType<typeof loadConfig>;
