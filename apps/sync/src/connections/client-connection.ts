import { gzipSync } from 'node:zlib';
import { can, CloseCode, MessageType, type NewsMessage, type Role } from '@mirro/contracts';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import type { RawData, WebSocket } from 'ws';
import { applyAwarenessUpdate, encodeAwarenessUpdate } from 'y-protocols/awareness';
import {
  messageYjsSyncStep1,
  messageYjsSyncStep2,
  messageYjsUpdate,
  writeSyncStep1,
  writeSyncStep2,
  writeUpdate,
} from 'y-protocols/sync';
import * as Y from 'yjs';
import type { RoomMember } from '../rooms/board-room';
import type { RoomLease } from '../rooms/room-registry';
import type { Identity } from './authenticate';

/**
 * Opening a big board sends all of it at once, which compresses well. The WebSocket's own
 * compression would also cover every cursor movement, and make those cost five times the CPU.
 */
const COMPRESS_FROM_BYTES = 32 * 1024;

type AwarenessChange = { added: number[]; removed: number[] };

/** One browser tab on a board. Translates between WebSocket messages and the room. */
export class ClientConnection implements RoomMember {
  readonly userId: string;
  role: Role;
  /** Awareness entries this tab created, removed again when it leaves. */
  private readonly awarenessIds = new Set<number>();

  constructor(
    private readonly webSocket: WebSocket,
    private readonly lease: RoomLease,
    identity: Identity,
  ) {
    this.userId = identity.userId;
    this.role = identity.role;
  }

  /**
   * Sync works in two steps, in both directions: "here is what I have" (step 1) is answered with
   * "here is what you are missing" (step 2). That is also how offline edits come in.
   */
  start(): void {
    const { room } = this.lease;
    room.members.add(this);
    room.awareness.on('change', this.trackAwarenessIds);
    this.webSocket.on('message', this.handleMessage);
    this.webSocket.on('close', this.handleClose);

    this.sendRole();
    this.send(MessageType.Sync, (encoder) => writeSyncStep1(encoder, room.doc));
    const present = [...room.awareness.getStates().keys()];
    if (present.length > 0) this.sendAwareness(encodeAwarenessUpdate(room.awareness, present));
  }

  sendUpdate(update: Uint8Array): void {
    this.send(MessageType.Sync, (encoder) => writeUpdate(encoder, update));
  }

  sendAwareness(update: Uint8Array): void {
    this.send(MessageType.Awareness, (encoder) => encoding.writeVarUint8Array(encoder, update));
  }

  sendNews(news: NewsMessage): void {
    this.send(news, () => {});
  }

  setRole(role: Role | null): void {
    if (!role) return this.webSocket.close(CloseCode.Forbidden);
    if (role === this.role) return;
    this.role = role;
    this.sendRole();
  }

  disconnect(): void {
    this.webSocket.close(1011);
  }

  private sendRole(): void {
    this.send(MessageType.Role, (encoder) => encoding.writeVarString(encoder, this.role));
  }

  private readonly handleMessage = (data: RawData) => {
    try {
      const decoder = decoding.createDecoder(data as Buffer);
      const type = decoding.readVarUint(decoder);
      if (type === MessageType.Sync) this.handleSync(decoder);
      if (type === MessageType.Awareness) {
        const update = decoding.readVarUint8Array(decoder);
        applyAwarenessUpdate(this.lease.room.awareness, update, this);
      }
    } catch {
      // 1003 means "unsupported data": the message was not valid.
      this.webSocket.close(1003);
    }
  };

  private handleSync(decoder: decoding.Decoder): void {
    const { doc } = this.lease.room;
    const kind = decoding.readVarUint(decoder);
    const payload = decoding.readVarUint8Array(decoder);
    switch (kind) {
      case messageYjsSyncStep1:
        return this.send(MessageType.Sync, (encoder) => writeSyncStep2(encoder, doc, payload));
      case messageYjsSyncStep2:
      case messageYjsUpdate:
        // The permission check that matters. Hiding buttons in the browser is only a courtesy.
        if (can(this.role, 'board:edit')) Y.applyUpdate(doc, payload, this);
        return;
    }
  }

  private readonly trackAwarenessIds = (change: AwarenessChange, origin: unknown) => {
    if (origin !== this) return;
    for (const id of change.added) this.awarenessIds.add(id);
    for (const id of change.removed) this.awarenessIds.delete(id);
  };

  private readonly handleClose = () => {
    const { room, release } = this.lease;
    room.members.delete(this);
    room.awareness.off('change', this.trackAwarenessIds);
    room.removeAwareness([...this.awarenessIds]);
    release();
  };

  private send(type: number, write: (encoder: encoding.Encoder) => void): void {
    if (this.webSocket.readyState !== this.webSocket.OPEN) return;
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, type);
    write(encoder);
    const message = encoding.toUint8Array(encoder);
    this.webSocket.send(message.length < COMPRESS_FROM_BYTES ? message : compress(message));
  }
}

function compress(message: Uint8Array): Uint8Array {
  return Buffer.concat([Uint8Array.of(MessageType.Compressed), gzipSync(message, { level: 1 })]);
}
