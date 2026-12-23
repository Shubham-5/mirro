import { NOTIFICATIONS_SHOWN, type NotificationSummary } from '@mirro/contracts';
import { schema, type Database } from '@mirro/db';
import { and, desc, eq, inArray, isNotNull, or } from 'drizzle-orm';

const { boardMembers, boards, comments, notifications, users, workspaceMembers } = schema;

export type NewNotification = Pick<
  typeof notifications.$inferInsert,
  'userId' | 'commentId' | 'kind'
>;

export async function insertNotifications(db: Pick<Database, 'insert'>, rows: NewNotification[]) {
  if (rows.length > 0) await db.insert(notifications).values(rows);
}

/** The newest ones, only from boards the user can still open. */
export async function selectNotifications(
  db: Database,
  userId: string,
): Promise<NotificationSummary[]> {
  const rows = await db
    .select({
      id: notifications.id,
      kind: notifications.kind,
      boardId: boards.id,
      boardTitle: boards.title,
      objectId: comments.objectId,
      text: comments.text,
      authorName: users.name,
      createdAt: notifications.createdAt,
      readAt: notifications.readAt,
    })
    .from(notifications)
    .innerJoin(comments, eq(comments.id, notifications.commentId))
    .innerJoin(users, eq(users.id, comments.authorId))
    .innerJoin(boards, eq(boards.id, comments.boardId))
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
    .where(
      and(
        eq(notifications.userId, userId),
        or(isNotNull(boardMembers.role), isNotNull(workspaceMembers.role)),
      ),
    )
    .orderBy(desc(notifications.createdAt))
    .limit(NOTIFICATIONS_SHOWN);
  return rows.map(({ readAt, ...row }) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    read: readAt !== null,
  }));
}

export async function markNotificationsRead(db: Database, userId: string, ids: string[]) {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), inArray(notifications.id, ids)));
}
