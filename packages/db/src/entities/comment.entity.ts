import { NOTIFICATION_KINDS } from '@mirro/contracts';
import { index, pgEnum, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { aiJobs } from './ai-job.entity';
import { boards } from './board.entity';
import { createdAt } from './columns';
import { users } from './user.entity';

/**
 * Comments live here and not in the live document, so that commenters never need permission to
 * write to the board itself.
 */
export const comments = pgTable(
  'comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    boardId: uuid('board_id')
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    /** An object in the live document. Comments stay when it is deleted, in case of an undo. */
    objectId: text('object_id').notNull(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    /** Set when the AI wrote it, so that undoing the job removes it again. */
    aiJobId: uuid('ai_job_id').references(() => aiJobs.id, { onDelete: 'cascade' }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    index('comments_board_idx').on(table.boardId, table.createdAt),
    index('comments_ai_job_idx').on(table.aiJobId),
  ],
);

export const notificationKind = pgEnum('notification_kind', NOTIFICATION_KINDS);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    commentId: uuid('comment_id')
      .notNull()
      .references(() => comments.id, { onDelete: 'cascade' }),
    kind: notificationKind('kind').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    // Also makes deleting a comment fast, which looks notifications up by comment.
    unique('notifications_comment_user_unique').on(table.commentId, table.userId),
    index('notifications_user_idx').on(table.userId, table.createdAt),
  ],
);
