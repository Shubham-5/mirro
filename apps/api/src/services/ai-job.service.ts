import type { AiJobInput } from '@mirro/contracts';
import {
  insertAiJob,
  removeAiComments,
  selectAiJobs,
  switchAiJobStatus,
  updateAiJob,
} from '@mirro/db';
import { BoardEvent, HttpError, publishBoardEvent } from '@mirro/server-kit';
import type { AppDependencies } from '../app';
import { conflict } from '../errors/http-error';

type Dependencies = Pick<AppDependencies, 'db' | 'redis' | 'sync' | 'aiQueue'>;

export const listAiJobs = ({ db }: Dependencies, boardId: string) => selectAiJobs(db, boardId);

/** Only writes the request down. The worker does the slow part. */
export async function createAiJob(
  { db, redis, aiQueue }: Dependencies,
  boardId: string,
  userId: string,
  input: AiJobInput,
) {
  const id = await insertAiJob(db, { boardId, requestedBy: userId, input });
  try {
    await aiQueue.add(input.kind, { jobId: id });
  } catch {
    const error = 'Could not start, please try again';
    await updateAiJob(db, id, { status: 'failed', error });
    throw new HttpError(503, error);
  }
  await publishBoardEvent(redis, BoardEvent.AiJobsChanged, boardId);
  return { id };
}

export async function undoAiJob({ db, redis, sync }: Dependencies, boardId: string, id: string) {
  const job = await switchAiJobStatus(db, boardId, id, 'done', 'undone');
  if (!job) throw conflict('There is nothing to undo');
  try {
    await sync.undoChanges(boardId, job.changes ?? []);
    await removeAiComments(db, id);
  } catch (error) {
    await switchAiJobStatus(db, boardId, id, 'undone', 'done');
    throw error;
  }
  await publishBoardEvent(redis, BoardEvent.AiJobsChanged, boardId);
  if (job.input.kind === 'critique') {
    await publishBoardEvent(redis, BoardEvent.CommentsChanged, boardId);
  }
}
