import type { AiJobKind } from '@mirro/contracts';
import type { z } from 'zod';

export type AiQuestion<Answer> = {
  kind: AiJobKind;
  instructions: string;
  /** Content written by users. Kept apart from the instructions, because it is not trusted. */
  data: unknown;
  schema: z.ZodType<Answer>;
};

/** All the rest of the app knows about AI. Another provider only needs to implement this. */
export type AiModel = {
  ask: <Answer>(question: AiQuestion<Answer>) => Promise<Answer>;
};
