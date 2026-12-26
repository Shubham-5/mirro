import { z } from 'zod';
import type { BoardPerson } from './comment.dto';
import type { CreateObjectInput, PatchObjectInput } from './object.dto';
import { plainText } from './text';

/** Where the user is looking, so that the result appears there if there is room. */
const near = z
  .object({ x: z.number().min(-1e7).max(1e7), y: z.number().min(-1e7).max(1e7) })
  .default({ x: 0, y: 0 });

export const MAX_NOTES_TO_GROUP = 200;

export const createAiJobSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('cluster'),
    objectIds: z.array(z.string().min(1).max(64)).min(2).max(MAX_NOTES_TO_GROUP),
  }),
  z.object({ kind: z.literal('diagram'), prompt: plainText(4000), near }),
  z.object({ kind: z.literal('summary'), near }),
  z.object({ kind: z.literal('critique') }),
]);
export type CreateAiJobInput = z.input<typeof createAiJobSchema>;
export type AiJobInput = z.infer<typeof createAiJobSchema>;
export type AiJobKind = AiJobInput['kind'];

/** In order, except for the last two, which can only follow others. */
export const AI_JOB_STATUSES = [
  'waiting',
  'reading',
  'thinking',
  'drawing',
  'done',
  'failed',
  'undone',
] as const;
export type AiJobStatus = (typeof AI_JOB_STATUSES)[number];

export type AiJobSummary = {
  id: string;
  kind: AiJobKind;
  status: AiJobStatus;
  /** Only for failed jobs. Safe to show. */
  error: string | null;
  requestedBy: BoardPerson;
  /** The objects it created, changed or commented on. */
  objectIds: string[];
  createdAt: string;
};

/** An edit prepared outside the live document. */
export type BoardChanges = {
  create: Array<CreateObjectInput & { id: string }>;
  update: Array<{ id: string; patch: PatchObjectInput }>;
};

/** What an edit did to one object: enough to take it back later. */
export type AppliedChange = {
  id: string;
  /** Null when the edit created the object. */
  before: PatchObjectInput | null;
  /** For a created object only its text, which decides whether an undo may remove it. */
  after: PatchObjectInput;
};
