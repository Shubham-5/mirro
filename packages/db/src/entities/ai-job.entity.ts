import { AI_JOB_STATUSES, type AiJobInput, type AppliedChange } from '@mirro/contracts';
import { index, json, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { boards } from './board.entity';
import { createdAt } from './columns';
import { users } from './user.entity';

export const aiJobStatus = pgEnum('ai_job_status', AI_JOB_STATUSES);

export const aiJobs = pgTable(
  'ai_jobs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    boardId: uuid('board_id')
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    requestedBy: uuid('requested_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    input: json('input').$type<AiJobInput>().notNull(),
    status: aiJobStatus('status').notNull().default('waiting'),
    error: text('error'),
    /** Set when done. This is what lets any editor undo the result, even days later. */
    changes: json('changes').$type<AppliedChange[]>(),
    createdAt: createdAt(),
  },
  (table) => [index('ai_jobs_board_idx').on(table.boardId, table.createdAt)],
);
