import { strongestRole, type Role } from '@mirro/contracts';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../client';
import { boardMembers, boards, workspaceMembers } from '../entities';

/** The role a user holds on a board, or null when they have no access or it does not exist. */
export async function findBoardRole(
  db: Database,
  boardId: string,
  userId: string,
): Promise<Role | null> {
  const [row] = await db
    .select({ boardRole: boardMembers.role, workspaceRole: workspaceMembers.role })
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
    .where(eq(boards.id, boardId));
  return row ? strongestRole([row.boardRole, row.workspaceRole]) : null;
}
