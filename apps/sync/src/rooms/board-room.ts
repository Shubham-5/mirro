import { setTimeout as sleep } from 'node:timers/promises';
import { readObjects } from '@mirro/board-model';
import type { NewsMessage, Role } from '@mirro/contracts';
import {
  appendBoardUpdate,
  compactBoardContent,
  insertAutomaticVersion,
  loadBoardContent,
  type Database,
} from '@mirro/db';
import type { FastifyBaseLogger } from 'fastify';
import {
  applyAwarenessUpdate,
  Awareness,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from 'y-protocols/awareness';
import * as Y from 'yjs';
import { BusMessage, type BusHandler, type RedisBus } from './redis-bus';
import { UpdateWriter } from './update-writer';
import { VersionTimer } from './version-timer';

/** Where a change came from. Changes that are already stored must not be stored again. */
const FROM_STORAGE = Symbol('storage');
const FROM_BUS = Symbol('bus');

const COMPACT_AFTER_SAVES = 200;
const SAVE_ATTEMPTS = 5;

/** What the room needs from a connected browser. */
export interface RoomMember {
  readonly userId: string;
  role: Role;
  sendUpdate(update: Uint8Array): void;
  sendAwareness(update: Uint8Array): void;
  sendNews(news: NewsMessage): void;
  setRole(role: Role | null): void;
  /** Ends the connection. The browser reconnects and sends again whatever we could not save. */
  disconnect(): void;
}

type AwarenessChange = { added: number[]; updated: number[]; removed: number[] };

/** One open board on this server: the live document, who is here, and saving. */
export class BoardRoom {
  readonly doc = new Y.Doc();
  readonly awareness = new Awareness(this.doc);
  readonly members = new Set<RoomMember>();

  private readonly writer = new UpdateWriter((update) => this.save(update));
  private readonly versionTimer = new VersionTimer(() => this.saveAutomaticVersion());
  private readonly handleBusMessage: BusHandler = (kind, payload) =>
    this.receiveFromBus(kind, payload);
  private savesSinceCompaction = 0;

  private constructor(
    readonly boardId: string,
    private readonly db: Database,
    private readonly bus: RedisBus,
    private readonly log: FastifyBaseLogger,
    private readonly onSaveFailed: () => void,
  ) {
    // The server itself is not a participant.
    this.awareness.setLocalState(null);
    this.doc.on('update', this.handleDocUpdate);
    this.awareness.on('update', this.handleAwarenessUpdate);
  }

  static async open(
    boardId: string,
    db: Database,
    bus: RedisBus,
    log: FastifyBaseLogger,
    onSaveFailed: () => void,
  ): Promise<BoardRoom> {
    const room = new BoardRoom(boardId, db, bus, log, onSaveFailed);
    // Subscribe before loading. Other servers publish only after saving, so every update either
    // is in what we load or arrives on the bus. Receiving one twice is harmless in Yjs.
    try {
      await bus.subscribe(boardId, room.handleBusMessage);
      await room.catchUp();
    } catch (error) {
      room.abandon();
      throw error;
    }
    bus.publish(boardId, BusMessage.AwarenessRequest);
    return room;
  }

  /** Runs an edit and resolves once it is stored. Used for edits that do not come from a browser. */
  async edit<T>(change: (doc: Y.Doc) => T): Promise<T> {
    const result = change(this.doc);
    await this.writer.flush();
    return result;
  }

  /** Applies whatever is stored that this copy does not have yet. */
  async catchUp(): Promise<void> {
    const parts = await loadBoardContent(this.db, this.boardId);
    this.doc.transact(() => {
      for (const part of parts) Y.applyUpdate(this.doc, part, FROM_STORAGE);
    }, FROM_STORAGE);
  }

  removeAwareness(clientIds: number[]): void {
    removeAwarenessStates(this.awareness, clientIds, null);
  }

  flush(): Promise<void> {
    return this.writer.flush();
  }

  async close(): Promise<void> {
    await this.bus.unsubscribe(this.boardId, this.handleBusMessage);
    await this.writer.flush();
    if (this.savesSinceCompaction > 0) await this.compact();
    await this.versionTimer.saveIfChanged();
    this.destroy();
  }

  /** Gives up without saving, for when loading or saving is broken. */
  abandon(): void {
    for (const member of this.members) member.disconnect();
    this.bus
      .unsubscribe(this.boardId, this.handleBusMessage)
      .catch((error) => this.log.error(error, 'Could not unsubscribe'));
    this.destroy();
  }

  private destroy(): void {
    this.versionTimer.cancel();
    this.awareness.destroy();
    this.doc.destroy();
  }

  private readonly handleDocUpdate = (update: Uint8Array, origin: unknown) => {
    for (const member of this.members) {
      if (member !== origin) member.sendUpdate(update);
    }
    if (origin === FROM_STORAGE || origin === FROM_BUS) return;
    // Failure is dealt with in save(); this only avoids an unhandled rejection.
    this.writer.add(update).catch(() => {});
  };

  private readonly handleAwarenessUpdate = (change: AwarenessChange, origin: unknown) => {
    const clientIds = [...change.added, ...change.updated, ...change.removed];
    const update = encodeAwarenessUpdate(this.awareness, clientIds);
    for (const member of this.members) {
      if (member !== origin) member.sendAwareness(update);
    }
    if (origin !== FROM_BUS) this.bus.publish(this.boardId, BusMessage.Awareness, update);
  };

  private receiveFromBus(...[kind, payload]: Parameters<BusHandler>): void {
    switch (kind) {
      case BusMessage.Update:
        return Y.applyUpdate(this.doc, payload, FROM_BUS);
      case BusMessage.Awareness:
        return applyAwarenessUpdate(this.awareness, payload, FROM_BUS);
      case BusMessage.AwarenessRequest: {
        const present = [...this.awareness.getStates().keys()];
        if (present.length === 0) return;
        const update = encodeAwarenessUpdate(this.awareness, present);
        return this.bus.publish(this.boardId, BusMessage.Awareness, update);
      }
    }
  }

  private async save(update: Uint8Array): Promise<void> {
    for (let attempt = 1; ; attempt++) {
      try {
        await appendBoardUpdate(this.db, this.boardId, update);
        break;
      } catch (error) {
        this.log.error({ error, boardId: this.boardId, attempt }, 'Could not save board update');
        if (attempt === SAVE_ATTEMPTS) {
          this.onSaveFailed();
          throw error;
        }
        await sleep(100 * 2 ** attempt);
      }
    }
    this.bus.publish(this.boardId, BusMessage.Update, update);
    this.versionTimer.noteChange();
    if (++this.savesSinceCompaction >= COMPACT_AFTER_SAVES) void this.compact();
  }

  private async saveAutomaticVersion(): Promise<void> {
    try {
      await insertAutomaticVersion(this.db, this.boardId, readObjects(this.doc));
    } catch (error) {
      // The board itself is safe; only this point in its history is missing.
      this.log.error({ error, boardId: this.boardId }, 'Could not save a version');
    }
  }

  private async compact(): Promise<void> {
    this.savesSinceCompaction = 0;
    try {
      await compactBoardContent(this.db, this.boardId, mergeIntoSnapshot);
    } catch (error) {
      // Nothing is lost: the updates are still stored and the next compaction picks them up.
      this.log.error({ error, boardId: this.boardId }, 'Could not compact board');
    }
  }
}

/** Loading into a document, rather than only merging bytes, also drops deleted content. */
function mergeIntoSnapshot(parts: Uint8Array[]): Uint8Array {
  const doc = new Y.Doc();
  doc.transact(() => {
    for (const part of parts) Y.applyUpdate(doc, part);
  });
  const state = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  return state;
}
