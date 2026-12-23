import { z } from 'zod';

/** Settings every server needs. */
export const commonEnv = z.object({
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  JWT_SECRET: z.string().min(32),
  INTERNAL_SECRET: z.string().min(32),
});

/** Comma-separated addresses of the sync servers, for calls from our other servers. */
export const syncInternalUrls = z
  .string()
  .transform((value) => value.split(',').map((url) => url.trim()))
  .pipe(z.array(z.url()).min(1));

/** Reads settings once at startup, so a missing one stops the server instead of failing later. */
export function parseEnv<T extends z.ZodType>(schema: T): z.infer<T> {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid environment settings:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
