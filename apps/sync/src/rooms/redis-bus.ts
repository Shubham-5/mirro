import { randomUUID } from 'node:crypto';
import { BoardEvent } from '@mirro/server-kit';
import type { FastifyBaseLogger } from 'fastify';
import type { Redis } from 'ioredis';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';

export const BusMessage = {
  /** A saved Yjs update. */
  Update: 0,
  /** Cursor positions and names. */
  Awareness: 1,
  /** "I just opened this board, who is here?" */
  AwarenessRequest: 2,
} as const;

type BusMessageKind = (typeof BusMessage)[keyof typeof BusMessage];
export type BusHandler = (kind: BusMessageKind, payload: Uint8Array) => void;

const channelFor = (boardId: string) => `mirro:board:${boardId}`;

/** Carries board messages between sync servers, so people on different servers share a board. */
export class RedisBus {
  private readonly instanceId = randomUUID();
  private readonly handlers = new Map<string, Set<BusHandler>>();
  private readonly eventHandlers = new Map<string, (boardId: string) => void>();
  private reconnected: () => void = () => {};

  private constructor(
    private readonly publisher: Redis,
    private readonly subscriber: Redis,
    private readonly log: FastifyBaseLogger,
  ) {}

  static async connect(redis: Redis, log: FastifyBaseLogger): Promise<RedisBus> {
    // Redis does not allow normal commands on a subscribed connection, hence a second one.
    const bus = new RedisBus(redis, redis.duplicate(), log);
    bus.subscriber.on('messageBuffer', (channel: Buffer, message: Buffer) =>
      bus.receive(channel.toString(), message),
    );
    bus.subscriber.on('error', (error) => log.error(error, 'Redis subscriber failed'));
    await bus.subscriber.subscribe(...Object.values(BoardEvent));
    bus.subscriber.on('ready', () => bus.reconnected());
    return bus;
  }

  /** News from the API, see BoardEvent. */
  onBoardEvent(event: BoardEvent, handler: (boardId: string) => void) {
    this.eventHandlers.set(event, handler);
  }

  /** Redis does not keep messages for us while we are away, so rooms must catch up themselves. */
  onReconnected(handler: () => void) {
    this.reconnected = handler;
  }

  async subscribe(boardId: string, handler: BusHandler): Promise<void> {
    const channel = channelFor(boardId);
    const handlers = this.handlers.get(channel) ?? new Set();
    handlers.add(handler);
    this.handlers.set(channel, handlers);
    await this.subscriber.subscribe(channel);
  }

  async unsubscribe(boardId: string, handler: BusHandler): Promise<void> {
    const channel = channelFor(boardId);
    const handlers = this.handlers.get(channel);
    handlers?.delete(handler);
    // A new room for the same board may already be listening.
    if (handlers && handlers.size === 0) {
      this.handlers.delete(channel);
      await this.subscriber.unsubscribe(channel);
    }
  }

  publish(boardId: string, kind: BusMessageKind, payload: Uint8Array = new Uint8Array()): void {
    const encoder = encoding.createEncoder();
    encoding.writeVarString(encoder, this.instanceId);
    encoding.writeVarUint(encoder, kind);
    encoding.writeVarUint8Array(encoder, payload);
    this.publisher
      .publish(channelFor(boardId), Buffer.from(encoding.toUint8Array(encoder)))
      .catch((error) => this.log.error(error, 'Could not publish to other sync servers'));
  }

  async close(): Promise<void> {
    await this.subscriber.quit();
  }

  private receive(channel: string, message: Buffer): void {
    const eventHandler = this.eventHandlers.get(channel);
    if (eventHandler) return eventHandler(message.toString());
    const decoder = decoding.createDecoder(message);
    if (decoding.readVarString(decoder) === this.instanceId) return;
    const kind = decoding.readVarUint(decoder) as BusMessageKind;
    const payload = decoding.readVarUint8Array(decoder);
    this.handlers.get(channel)?.forEach((handler) => handler(kind, payload));
  }
}
