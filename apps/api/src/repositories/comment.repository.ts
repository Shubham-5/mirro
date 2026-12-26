import type { CommentSummary } from '@mirro/contracts';
import { schema, type Database } from '@mirro/db';
import { and, asc, eq, isNull } from 'drizzle-orm';

const { comments, users } = schema;

export type NewComment = { boardId: string; objectId: string; authorId: string; text: string };

export async function insertComment(db: Pick<Database, 'insert'>, comment: NewComment) {
  const [row] = await db.insert(comments).values(comment).returning({ id: comments.id });
  return row!.id;
}

/** Everything not resolved yet, oldest first. */
export async function selectOpenComments(db: Database, boardId: string): Promise<CommentSummary[]> {
  const rows = await db
    .select({
      id: comments.id,
      objectId: comments.objectId,
      text: comments.text,
      author: { id: users.id, name: users.name },
      aiJobId: comments.aiJobId,
      createdAt: comments.createdAt,
    })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.authorId))
    .where(and(eq(comments.boardId, boardId), isNull(comments.resolvedAt)))
    .orderBy(asc(comments.createdAt));
  return rows.map(({ aiJobId, createdAt, ...row }) => ({
    ...row,
    fromAi: aiJobId !== null,
    createdAt: createdAt.toISOString(),
  }));
}

const isOpenOn = (boardId: string, objectId: string) =>
  and(eq(comments.boardId, boardId), eq(comments.objectId, objectId), isNull(comments.resolvedAt));

export async function selectParticipantIds(
  db: Pick<Database, 'selectDistinct'>,
  boardId: string,
  objectId: string,
): Promise<string[]> {
  const rows = await db
    .selectDistinct({ id: comments.authorId })
    .from(comments)
    .where(isOpenOn(boardId, objectId));
  return rows.map((row) => row.id);
}

export async function markCommentsResolved(db: Database, boardId: string, objectId: string) {
  await db.update(comments).set({ resolvedAt: new Date() }).where(isOpenOn(boardId, objectId));
}

export async function findComment(db: Database, boardId: string, commentId: string) {
  const [row] = await db
    .select()
    .from(comments)
    .where(and(eq(comments.id, commentId), eq(comments.boardId, boardId)));
  return row ?? null;
}

export async function removeComment(db: Database, commentId: string) {
  await db.delete(comments).where(eq(comments.id, commentId));
}
