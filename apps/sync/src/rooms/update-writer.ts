import * as Y from 'yjs';

type Save = (update: Uint8Array) => Promise<void>;

/**
 * Saves updates in order, one write at a time. Whatever arrives during a write is merged into the
 * next one, so a burst of edits costs a few inserts instead of thousands.
 */
export class UpdateWriter {
  private waiting: Uint8Array[] = [];
  private nextBatch: Promise<void> | null = null;
  private lastBatch: Promise<void> = Promise.resolve();

  constructor(private readonly save: Save) {}

  /** Resolves when this update is safely stored. */
  add(update: Uint8Array): Promise<void> {
    this.waiting.push(update);
    if (!this.nextBatch) {
      this.nextBatch = this.lastBatch.then(() => this.saveWaiting());
      this.lastBatch = this.nextBatch;
    }
    return this.nextBatch;
  }

  /** Resolves when everything added so far is stored. */
  flush(): Promise<void> {
    return this.lastBatch;
  }

  private saveWaiting(): Promise<void> {
    const batch = this.waiting;
    this.waiting = [];
    this.nextBatch = null;
    return this.save(batch.length === 1 ? batch[0]! : Y.mergeUpdates(batch));
  }
}
