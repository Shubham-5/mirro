import type { WorkspaceSummary } from '@mirro/contracts';
import { schema, type Database } from '@mirro/db';
import { asc, eq } from 'drizzle-orm';

const { workspaces, workspaceMembers } = schema;

export async function insertWorkspace(
  db: Pick<Database, 'insert'>,
  name: string,
  ownerId: string,
): Promise<WorkspaceSummary> {
  const [workspace] = await db.insert(workspaces).values({ name }).returning();
  await db
    .insert(workspaceMembers)
    .values({ workspaceId: workspace!.id, userId: ownerId, role: 'owner' });
  return { id: workspace!.id, name, role: 'owner' };
}

export async function selectWorkspaces(db: Database, userId: string): Promise<WorkspaceSummary[]> {
  return db
    .select({ id: workspaces.id, name: workspaces.name, role: workspaceMembers.role })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(eq(workspaceMembers.userId, userId))
    .orderBy(asc(workspaces.createdAt));
}
