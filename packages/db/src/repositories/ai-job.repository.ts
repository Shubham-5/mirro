import type { AiJobInput, AiJobStatus, AiJobSummary } from '@mirro/contracts';
import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../client';
import { aiJobs, users } from '../entities';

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
  return rows.map(({ job, requestedBy }) => ({
    id: job.id,
    kind: job.input.kind,
    status: job.status,
    error: job.error,
    requestedBy,
    objectIds: job.changes?.map((change) => change.id) ?? [],
    createdAt: job.createdAt.toISOString(),
  }));
}

export async function findAiJob(db: Database, id: string) {
  const [row] = await db.select().from(aiJobs).where(eq(aiJobs.id, id));
  return row ?? null;
}

export async function updateAiJob(
  db: Database,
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
