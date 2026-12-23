import { MessageType, type NewsMessage } from '@mirro/contracts';
import { findBoardRole, type Database } from '@mirro/db';
import type { FastifyBaseLogger } from 'fastify';
import { BoardRoom } from './board-room';
import type { RedisBus } from './redis-bus';

/** Keeps a board in memory briefly after the last person leaves, since people often come back. */
const IDLE_BEFORE_CLOSE_MS = 30_000;

type Entry = {
  opening: Promise<BoardRoom>;
  users: number;
  closeTimer?: NodeJS.Timeout;
};

export type RoomLease = { room: BoardRoom; release: () => void };

/** Opens each board at most once on this server and closes it when nobody uses it. */
export class RoomRegistry {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly db: Database,
    private readonly bus: RedisBus,
    private readonly log: FastifyBaseLogger,
  ) {}

  /** The room stays open until `release` is called. */
  async acquire(boardId: string): Promise<RoomLease> {
    const entry = this.entries.get(boardId) ?? this.open(boardId);
    entry.users++;
    clearTimeout(entry.closeTimer);

    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      entry.users--;
      if (entry.users === 0) this.closeLater(boardId, entry);
    };

    try {
      return { room: await entry.opening, release };
    } catch (error) {
      release();
      throw error;
    }
  }

  /** Borrows a room for a single operation. */
  async use<T>(boardId: string, action: (room: BoardRoom) => T | Promise<T>): Promise<T> {
    const { room, release } = await this.acquire(boardId);
    try {
      return await action(room);
    } finally {
      release();
    }
  }

  async refreshRoles(boardId: string): Promise<void> {
    const room = await this.entries.get(boardId)?.opening.catch(() => null);
    if (!room) return;
    for (const member of room.members) {
      try {
        member.setRole(await findBoardRole(this.db, boardId, member.userId));
      } catch (error) {
        // Unsure about the role, so make the client connect again and be checked then.
        this.log.error({ error, boardId }, 'Could not refresh a role');
        member.disconnect();
      }
    }
  }

  /** Tells every browser on the board to load something again. */
  async announce(boardId: string, news: NewsMessage): Promise<void> {
    const room = await this.entries.get(boardId)?.opening.catch(() => null);
    room?.members.forEach((member) => member.sendNews(news));
  }

  async catchUpAll(): Promise<void> {
    for (const [boardId, entry] of this.entries) {
      try {
        await (await entry.opening).catchUp();
        // Other news came through Redis too, and we may have missed some.
        await this.refreshRoles(boardId);
        await this.announce(boardId, MessageType.CommentsChanged);
        await this.announce(boardId, MessageType.AiJobsChanged);
      } catch (error) {
        this.log.error({ error, boardId }, 'Could not catch up after reconnecting to Redis');
      }
    }
  }

  async closeAll(): Promise<void> {
    const entries = [...this.entries.values()];
    this.entries.clear();
    await Promise.allSettled(
      entries.map(async (entry) => {
        clearTimeout(entry.closeTimer);
        await (await entry.opening).close();
      }),
    );
  }

  private open(boardId: string): Entry {
    const entry: Entry = {
      users: 0,
      opening: BoardRoom.open(boardId, this.db, this.bus, this.log, () =>
        this.abandon(boardId, entry),
      ),
    };
    entry.opening.catch(() => this.forget(boardId, entry));
    this.entries.set(boardId, entry);
    return entry;
  }

  private closeLater(boardId: string, entry: Entry): void {
    entry.closeTimer = setTimeout(async () => {
      try {
        const room = await entry.opening;
        await room.flush();
        // Someone may have joined while we were saving.
        if (entry.users > 0 || !this.forget(boardId, entry)) return;
        await room.close();
      } catch (error) {
        this.log.error({ error, boardId }, 'Could not close board');
      }
    }, IDLE_BEFORE_CLOSE_MS);
    entry.closeTimer.unref();
  }

  /** Drops a room that can no longer save. The next visitor gets a fresh one from storage. */
  private async abandon(boardId: string, entry: Entry): Promise<void> {
    if (this.forget(boardId, entry)) (await entry.opening).abandon();
  }

  private forget(boardId: string, entry: Entry): boolean {
    if (this.entries.get(boardId) !== entry) return false;
    return this.entries.delete(boardId);
  }
}
