import { strongestRole, type BoardSummary } from '@mirro/contracts';
import { schema, type Database } from '@mirro/db';
import { and, desc, eq, isNotNull, or } from 'drizzle-orm';

const { boards, boardMembers, workspaceMembers } = schema;

type BoardDetails = Omit<BoardSummary, 'role'>;

const toDetails = (row: typeof boards.$inferSelect): BoardDetails => ({
  id: row.id,
  workspaceId: row.workspaceId,
  title: row.title,
  updatedAt: row.updatedAt.toISOString(),
});

export async function insertBoard(
  db: Pick<Database, 'insert'>,
  workspaceId: string,
  title: string,
): Promise<BoardDetails> {
  const [row] = await db.insert(boards).values({ workspaceId, title }).returning();
  return toDetails(row!);
}

/** Boards from the user's workspaces plus boards shared with them directly. */
export async function selectBoards(db: Database, userId: string): Promise<BoardSummary[]> {
  const rows = await db
    .select({ board: boards, boardRole: boardMembers.role, workspaceRole: workspaceMembers.role })
    .from(boards)
    .leftJoin(
      boardMembers,
      and(eq(boardMembers.boardId, boards.id), eq(boardMembers.userId, userId)),
    )
    .leftJoin(
      workspaceMembers,
      and(
        eq(workspaceMembers.workspaceId, boards.workspaceId),
        eq(workspaceMembers.userId, userId),
      ),
    )
    .where(or(isNotNull(boardMembers.role), isNotNull(workspaceMembers.role)))
    .orderBy(desc(boards.updatedAt));
  return rows.map((row) => ({
    ...toDetails(row.board),
    role: strongestRole([row.boardRole, row.workspaceRole])!,
  }));
}

export async function findBoard(db: Database, boardId: string): Promise<BoardDetails | null> {
  const [row] = await db.select().from(boards).where(eq(boards.id, boardId));
  return row ? toDetails(row) : null;
}

export async function updateBoardTitle(db: Database, boardId: string, title: string) {
  await db.update(boards).set({ title }).where(eq(boards.id, boardId));
}

export async function removeBoard(db: Database, boardId: string) {
  await db.delete(boards).where(eq(boards.id, boardId));
}
