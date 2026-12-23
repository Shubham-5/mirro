import { eq, inArray } from 'drizzle-orm';
import type { Database } from '../client';
import { boards, boardSnapshots, boardUpdates } from '../entities';

type Reader = Pick<Database, 'select'>;

/** Everything needed to rebuild a board: its snapshot followed by the updates saved since. */
export async function loadBoardContent(db: Database, boardId: string): Promise<Uint8Array[]> {
  // Both reads must see the same moment. Otherwise a compaction finishing in between would give us
  // the old snapshot without the updates it had just absorbed.
  const { parts } = await db.transaction((tx) => readContent(tx, boardId), {
    isolationLevel: 'repeatable read',
    accessMode: 'read only',
  });
  return parts;
}

export async function appendBoardUpdate(
  db: Database,
  boardId: string,
  data: Uint8Array,
): Promise<void> {
  await db.insert(boardUpdates).values({ boardId, data });
}

/** Folds all saved updates into the snapshot. `merge` combines the parts into one state. */
export async function compactBoardContent(
  db: Database,
  boardId: string,
  merge: (parts: Uint8Array[]) => Uint8Array,
): Promise<void> {
  await db.transaction(async (tx) => {
    // One compaction per board at a time. NO KEY UPDATE still lets others append updates.
    await tx
      .select({ id: boards.id })
      .from(boards)
      .where(eq(boards.id, boardId))
      .for('no key update');

    const { parts, updateIds } = await readContent(tx, boardId);
    if (updateIds.length === 0) return;

    const state = merge(parts);
    await tx
      .insert(boardSnapshots)
      .values({ boardId, state })
      .onConflictDoUpdate({
        target: boardSnapshots.boardId,
        set: { state, updatedAt: new Date() },
      });
    // Delete exactly the rows we merged. "Everything up to the highest id" would be wrong: a
    // slower transaction can commit a lower id after we have read.
    await tx.delete(boardUpdates).where(inArray(boardUpdates.id, updateIds));
    await tx.update(boards).set({ updatedAt: new Date() }).where(eq(boards.id, boardId));
  });
}

async function readContent(reader: Reader, boardId: string) {
  const [snapshot] = await reader
    .select({ state: boardSnapshots.state })
    .from(boardSnapshots)
    .where(eq(boardSnapshots.boardId, boardId));
  const updates = await reader
    .select({ id: boardUpdates.id, data: boardUpdates.data })
    .from(boardUpdates)
    .where(eq(boardUpdates.boardId, boardId))
    .orderBy(boardUpdates.id);
  return {
    parts: [...(snapshot ? [snapshot.state] : []), ...updates.map((update) => update.data)],
    updateIds: updates.map((update) => update.id),
  };
}
