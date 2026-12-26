import type { AiJobInput, AiJobStatus, AiJobSummary } from '@mirro/contracts';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../client';
import { aiJobs, comments, users } from '../entities';

const JOBS_SHOWN = 10;

export async function insertAiJob(
  db: Database,
  job: { boardId: string; requestedBy: string; input: AiJobInput },
): Promise<string> {
  const [row] = await db.insert(aiJobs).values(job).returning({ id: aiJobs.id });
  return row!.id;
}

/** Newest first. */
export async function selectAiJobs(db: Database, boardId: string): Promise<AiJobSummary[]> {
  const rows = await db
    .select({ job: aiJobs, requestedBy: { id: users.id, name: users.name } })
    .from(aiJobs)
    .innerJoin(users, eq(users.id, aiJobs.requestedBy))
    .where(eq(aiJobs.boardId, boardId))
    .orderBy(desc(aiJobs.createdAt))
    .limit(JOBS_SHOWN);
  const commented = await selectAiComments(
    db,
    rows.filter(({ job }) => job.input.kind === 'critique').map(({ job }) => job.id),
  );
  return rows.map(({ job, requestedBy }) => ({
    id: job.id,
    kind: job.input.kind,
    status: job.status,
    error: job.error,
    requestedBy,
    objectIds: [
      ...(job.changes ?? []).map((change) => change.id),
      ...commented.filter(({ jobId }) => jobId === job.id).map(({ objectId }) => objectId),
    ],
    createdAt: job.createdAt.toISOString(),
  }));
}

export async function findAiJob(db: Database, id: string) {
  const [row] = await db.select().from(aiJobs).where(eq(aiJobs.id, id));
  return row ?? null;
}

export async function updateAiJob(
  db: Pick<Database, 'update'>,
  id: string,
  values: Partial<Pick<typeof aiJobs.$inferInsert, 'status' | 'error' | 'changes'>>,
) {
  await db.update(aiJobs).set(values).where(eq(aiJobs.id, id));
}

/** Changes the status only if it still is `from`, so that of two people clicking, one wins. */
export async function switchAiJobStatus(
  db: Database,
  boardId: string,
  id: string,
  from: AiJobStatus,
  to: AiJobStatus,
) {
  const [row] = await db
    .update(aiJobs)
    .set({ status: to })
    .where(and(eq(aiJobs.id, id), eq(aiJobs.boardId, boardId), eq(aiJobs.status, from)))
    .returning();
  return row ?? null;
}

export type AiComment = { objectId: string; text: string };

export async function insertAiComments(
  db: Pick<Database, 'insert'>,
  job: { id: string; boardId: string; requestedBy: string },
  list: AiComment[],
) {
  if (list.length === 0) return;
  const { id: aiJobId, boardId, requestedBy: authorId } = job;
  await db.insert(comments).values(list.map((each) => ({ ...each, aiJobId, boardId, authorId })));
}

export async function removeAiComments(db: Database, jobId: string) {
  await db.delete(comments).where(eq(comments.aiJobId, jobId));
}

async function selectAiComments(db: Database, jobIds: string[]) {
  if (jobIds.length === 0) return [];
  return db
    .selectDistinct({ jobId: comments.aiJobId, objectId: comments.objectId })
    .from(comments)
    .where(inArray(comments.aiJobId, jobIds));
}
