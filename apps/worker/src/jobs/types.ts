import type { AiJobInput, AiJobKind, BoardChanges, BoardObject } from '@mirro/contracts';
import type { AiComment } from '@mirro/db';
import type { AiModel } from '../ai/ai-model';

export type JobResult = BoardChanges & { comments?: AiComment[] };

/** Turns an answer into edits and comments, given the board as it is by then. */
export type Draw = (objects: BoardObject[]) => JobResult;

/**
 * Asks the AI about the board and returns how to draw the answer. Two steps, because people keep
 * editing while the AI is thinking: the drawing must fit the board as it is afterwards.
 */
export type Job<Kind extends AiJobKind> = (
  ai: AiModel,
  objects: BoardObject[],
  input: Extract<AiJobInput, { kind: Kind }>,
) => Promise<Draw>;
