import { bigserial, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { boards } from './board.entity';
import { bytea, createdAt } from './columns';

/** The compacted board: one row holding everything up to the last compaction. */
export const boardSnapshots = pgTable('board_snapshots', {
  boardId: uuid('board_id')
    .primaryKey()
    .references(() => boards.id, { onDelete: 'cascade' }),
  state: bytea('state').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Yjs updates saved since the last compaction. Append-only until compaction removes them. */
export const boardUpdates = pgTable(
  'board_updates',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    boardId: uuid('board_id')
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    data: bytea('data').notNull(),
    createdAt: createdAt(),
  },
  (table) => [index('board_updates_board_idx').on(table.boardId, table.id)],
);
