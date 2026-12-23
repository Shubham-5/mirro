import type { BoardObject } from '@mirro/contracts';
import { index, integer, json, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { boards } from './board.entity';
import { createdAt } from './columns';
import { users } from './user.entity';

/** A board as it looked at one moment. Plain objects, because restoring is an ordinary edit. */
export const boardVersions = pgTable(
  'board_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    boardId: uuid('board_id')
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    /** Null for versions saved automatically. */
    name: text('name'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    /** `json`, not `jsonb`: jsonb rejects some characters people can paste, and we never search it. */
    objects: json('objects').$type<BoardObject[]>().notNull(),
    objectCount: integer('object_count').notNull(),
    createdAt: createdAt(),
  },
  (table) => [index('board_versions_board_idx').on(table.boardId, table.createdAt)],
);
