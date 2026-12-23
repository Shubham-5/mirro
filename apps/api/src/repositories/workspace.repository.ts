import type { Role, WorkspaceSummary } from '@mirro/contracts';
import { schema, type Database } from '@mirro/db';
import { and, asc, eq } from 'drizzle-orm';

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

export async function findWorkspaceRole(
  db: Database,
  workspaceId: string,
  userId: string,
): Promise<Role | null> {
  const [row] = await db
    .select({ role: workspaceMembers.role })
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)));
  return row?.role ?? null;
}
