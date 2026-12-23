import type { BoardObject, VersionDetails, VersionSummary } from '@mirro/contracts';
import { and, desc, eq, gt, inArray, isNull } from 'drizzle-orm';
import type { Database } from '../client';
import { boardVersions, users } from '../entities';

const AUTOMATIC_VERSIONS_KEPT = 50;
/** Two sync servers may notice at the same time that a board went quiet. One version is enough. */
const AUTOMATIC_VERSION_GAP_MS = 60_000;

const summaryColumns = {
  id: boardVersions.id,
  name: boardVersions.name,
  createdBy: users.name,
  createdAt: boardVersions.createdAt,
  objectCount: boardVersions.objectCount,
};

export type NewVersion = { name: string; createdBy: string; objects: BoardObject[] };

export async function insertVersion(
  db: Database,
  boardId: string,
  { name, createdBy, objects }: NewVersion,
): Promise<string> {
  const [row] = await db
    .insert(boardVersions)
    .values({ boardId, name, createdBy, objects, objectCount: objects.length })
    .returning({ id: boardVersions.id });
  return row!.id;
}

/** Saves an unnamed version and drops the oldest unnamed ones. Named versions are kept forever. */
export async function insertAutomaticVersion(
  db: Database,
  boardId: string,
  objects: BoardObject[],
): Promise<void> {
  const isAutomatic = and(eq(boardVersions.boardId, boardId), isNull(boardVersions.name));
  const recently = new Date(Date.now() - AUTOMATIC_VERSION_GAP_MS);
  const [recent] = await db
    .select({ id: boardVersions.id })
    .from(boardVersions)
    .where(and(isAutomatic, gt(boardVersions.createdAt, recently)))
    .limit(1);
  if (recent) return;

  await db.insert(boardVersions).values({ boardId, objects, objectCount: objects.length });
  const tooOld = db
    .select({ id: boardVersions.id })
    .from(boardVersions)
    .where(isAutomatic)
    .orderBy(desc(boardVersions.createdAt))
    .offset(AUTOMATIC_VERSIONS_KEPT);
  await db.delete(boardVersions).where(inArray(boardVersions.id, tooOld));
}

/** Newest first, without the objects, which can be large. */
export async function selectVersions(db: Database, boardId: string): Promise<VersionSummary[]> {
  const rows = await db
    .select(summaryColumns)
    .from(boardVersions)
    .leftJoin(users, eq(users.id, boardVersions.createdBy))
    .where(eq(boardVersions.boardId, boardId))
    .orderBy(desc(boardVersions.createdAt));
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export async function findVersion(
  db: Database,
  boardId: string,
  versionId: string,
): Promise<VersionDetails | null> {
  const [row] = await db
    .select({ ...summaryColumns, objects: boardVersions.objects })
    .from(boardVersions)
    .leftJoin(users, eq(users.id, boardVersions.createdBy))
    .where(and(eq(boardVersions.id, versionId), eq(boardVersions.boardId, boardId)));
  return row ? { ...row, createdAt: row.createdAt.toISOString() } : null;
}
