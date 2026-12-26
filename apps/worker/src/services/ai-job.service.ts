import type { AiJobStatus } from '@mirro/contracts';
import { findAiJob, insertAiComments, updateAiJob, type Database } from '@mirro/db';
import { BoardEvent, publishBoardEvent, type SyncClient } from '@mirro/server-kit';
import type { Redis } from 'ioredis';
import type { Logger } from 'pino';
import type { AiModel } from '../ai/ai-model';
import { JobError } from '../errors/job-error';
import { prepareJob } from '../jobs';

export type JobDependencies = {
  db: Database;
  redis: Redis;
  sync: SyncClient;
  ai: AiModel;
  log: Logger;
};

type Progress = { status: AiJobStatus; error?: string };

const FINISHED: AiJobStatus[] = ['done', 'failed', 'undone'];

export async function runAiJob(deps: JobDependencies, jobId: string): Promise<void> {
  const { db, sync, ai, log } = deps;
  const job = await findAiJob(db, jobId);
  // The board was deleted while the job was waiting.
  if (!job) return;
  const { boardId, input } = job;
  const report = (progress: Progress) => reportProgress(deps, jobId, boardId, progress);

  try {
    await report({ status: 'reading' });
    const { objects } = await sync.listObjects(boardId);
    await report({ status: 'thinking' });
    const draw = await prepareJob(ai, objects, input);
    await report({ status: 'drawing' });
    const latest = await sync.listObjects(boardId);
    const { comments = [], ...changes } = draw(latest.objects);
    const { applied } = await sync.applyChanges(boardId, changes);
    // Together, so that there are never comments that nobody can undo.
    await db.transaction(async (tx) => {
      await insertAiComments(tx, job, comments);
      await updateAiJob(tx, jobId, { status: 'done', error: null, changes: applied });
    });
    await announce(deps, BoardEvent.AiJobsChanged, boardId);
    if (comments.length > 0) await announce(deps, BoardEvent.CommentsChanged, boardId);
  } catch (error) {
    log.error({ err: error, jobId, kind: input.kind }, 'AI job failed');
    const message = error instanceof JobError ? error.message : 'Something went wrong';
    await report({ status: 'failed', error: message });
  }
}

/** For jobs whose worker stopped halfway. */
export async function failInterruptedJob(deps: JobDependencies, jobId: string): Promise<void> {
  const job = await findAiJob(deps.db, jobId);
  // It may have stopped just after finishing. That result must stay undoable.
  if (!job || FINISHED.includes(job.status)) return;
  const error = 'This was interrupted, please try again';
  await reportProgress(deps, jobId, job.boardId, { status: 'failed', error });
}

async function reportProgress(
  deps: JobDependencies,
  jobId: string,
  boardId: string,
  progress: Progress,
): Promise<void> {
  await updateAiJob(deps.db, jobId, progress);
  await announce(deps, BoardEvent.AiJobsChanged, boardId);
}

async function announce(
  { redis, log }: JobDependencies,
  event: BoardEvent,
  boardId: string,
): Promise<void> {
  try {
    await publishBoardEvent(redis, event, boardId);
  } catch (error) {
    // Browsers see it on their next refresh. The job itself must not fail over this.
    log.error({ err: error, boardId, event }, 'Could not announce a change');
  }
}
