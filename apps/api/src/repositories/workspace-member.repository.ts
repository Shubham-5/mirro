import type { Member, Role } from '@mirro/contracts';
import { schema, type Database } from '@mirro/db';
import { and, asc, eq } from 'drizzle-orm';

const { boards, users, workspaceMembers, workspaces } = schema;

type Reader = Pick<Database, 'select'>;

const membership = (workspaceId: string, userId: string) =>
  and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId));

export async function findWorkspaceRole(
  db: Reader,
  workspaceId: string,
  userId: string,
): Promise<Role | null> {
  const [row] = await db
    .select({ role: workspaceMembers.role })
    .from(workspaceMembers)
    .where(membership(workspaceId, userId));
  return row?.role ?? null;
}

export async function selectWorkspaceMembers(db: Reader, workspaceId: string): Promise<Member[]> {
  return db
    .select({ userId: users.id, name: users.name, email: users.email, role: workspaceMembers.role })
    .from(workspaceMembers)
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(eq(workspaceMembers.workspaceId, workspaceId))
    .orderBy(asc(users.name));
}

/** Makes other member changes in this workspace wait until the transaction ends. */
export async function lockWorkspace(tx: Reader, workspaceId: string) {
  await tx
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .for('no key update');
}

export async function upsertWorkspaceMember(
  db: Pick<Database, 'insert'>,
  workspaceId: string,
  userId: string,
  role: Role,
) {
  await db
    .insert(workspaceMembers)
    .values({ workspaceId, userId, role })
    .onConflictDoUpdate({
      target: [workspaceMembers.workspaceId, workspaceMembers.userId],
      set: { role },
    });
}

export async function removeWorkspaceMember(
  db: Pick<Database, 'delete'>,
  workspaceId: string,
  userId: string,
) {
  await db.delete(workspaceMembers).where(membership(workspaceId, userId));
}

export async function selectWorkspaceBoardIds(db: Reader, workspaceId: string): Promise<string[]> {
  const rows = await db
    .select({ id: boards.id })
    .from(boards)
    .where(eq(boards.workspaceId, workspaceId));
  return rows.map((row) => row.id);
}
