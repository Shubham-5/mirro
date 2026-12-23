import type { BoardMember, BoardPerson, Role, ShareLink } from '@mirro/contracts';
import { schema, type Database } from '@mirro/db';
import { and, asc, eq } from 'drizzle-orm';
import { union } from 'drizzle-orm/pg-core';

const { boardMembers, boards, shareLinks, users, workspaceMembers } = schema;

const toShareLink = (row: typeof shareLinks.$inferSelect): ShareLink => ({
  id: row.id,
  token: row.token,
  role: row.role,
  createdAt: row.createdAt.toISOString(),
});

export async function insertShareLink(db: Database, boardId: string, token: string, role: Role) {
  const [row] = await db.insert(shareLinks).values({ boardId, token, role }).returning();
  return toShareLink(row!);
}

export async function selectShareLinks(db: Database, boardId: string): Promise<ShareLink[]> {
  const rows = await db
    .select()
    .from(shareLinks)
    .where(eq(shareLinks.boardId, boardId))
    .orderBy(asc(shareLinks.createdAt));
  return rows.map(toShareLink);
}

export async function findShareLink(db: Database, token: string) {
  const [row] = await db.select().from(shareLinks).where(eq(shareLinks.token, token));
  return row ?? null;
}

export async function removeShareLink(db: Database, boardId: string, linkId: string) {
  await db
    .delete(shareLinks)
    .where(and(eq(shareLinks.id, linkId), eq(shareLinks.boardId, boardId)));
}

export async function selectBoardMembers(db: Database, boardId: string): Promise<BoardMember[]> {
  return db
    .select({ userId: users.id, name: users.name, email: users.email, role: boardMembers.role })
    .from(boardMembers)
    .innerJoin(users, eq(users.id, boardMembers.userId))
    .where(eq(boardMembers.boardId, boardId))
    .orderBy(asc(users.name));
}

/** Everyone who can open the board, through the board itself or through its workspace. */
export async function selectBoardPeople(db: Database, boardId: string): Promise<BoardPerson[]> {
  const person = { id: users.id, name: users.name };
  const throughBoard = db
    .select(person)
    .from(boardMembers)
    .innerJoin(users, eq(users.id, boardMembers.userId))
    .where(eq(boardMembers.boardId, boardId));
  const throughWorkspace = db
    .select(person)
    .from(boards)
    .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, boards.workspaceId))
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(eq(boards.id, boardId));
  return union(throughBoard, throughWorkspace).orderBy(asc(users.name));
}

export async function upsertBoardMember(
  db: Pick<Database, 'insert'>,
  boardId: string,
  userId: string,
  role: Role,
) {
  await db
    .insert(boardMembers)
    .values({ boardId, userId, role })
    .onConflictDoUpdate({ target: [boardMembers.boardId, boardMembers.userId], set: { role } });
}

export async function removeBoardMember(db: Database, boardId: string, userId: string) {
  await db
    .delete(boardMembers)
    .where(and(eq(boardMembers.boardId, boardId), eq(boardMembers.userId, userId)));
}
