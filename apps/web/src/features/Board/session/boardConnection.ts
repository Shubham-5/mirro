import { CloseCode, MessageType, roleSchema, SILENCE_LIMIT_MS, type Role } from '@mirro/contracts';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import {
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
  type Awareness,
} from 'y-protocols/awareness';
import {
  messageYjsSyncStep2,
  readSyncMessage,
  writeSyncStep1,
  writeUpdate,
} from 'y-protocols/sync';
import type * as Y from 'yjs';
import type { ConnectionStatus } from '../types';
import { gunzip } from '../utils/gunzip';
import { FIRST_RETRY_MS, SLOWEST_RETRY_MS } from './constants';
import { takeSocket } from './earlySocket';

export type BoardConnectionOptions = {
  /** For example wss://host/sync/<boardId> */
  url: string;
  token: string;
  doc: Y.Doc;
  awareness: Awareness;
  onStatus?: (status: ConnectionStatus) => void;
  onRole?: (role: Role) => void;
  /** Called each time the board is up to date with the server. */
  onSynced?: () => void;
  onCommentsChanged?: () => void;
  onAiJobsChanged?: () => void;
};

/**
 * Keeps a document in sync with the server, reconnecting for as long as it takes.
 *
 * Edits made while offline need no special handling: on every connect both sides say what they
 * have, and each sends what the other is missing.
 */
export class BoardConnection {
  private socket: WebSocket | null = null;
  private ready = false;
  private stopped = false;
  private attempts = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private silenceTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: BoardConnectionOptions) {
    options.doc.on('update', this.handleDocUpdate);
    options.awareness.on('update', this.handleAwarenessUpdate);
    this.connect();
  }

  /** Skips the wait before the next retry. Call it when the browser reports it is online again. */
  retryNow(): void {
    if (this.stopped || this.socket) return;
    clearTimeout(this.retryTimer);
    this.connect();
  }

  /**
   * Treats the connection as lost without waiting for the browser to notice, which can take
   * minutes. Call it when the browser reports it is offline.
   */
  dropConnection(): void {
    const { socket } = this;
    if (!socket) return;
    // A socket without a network cannot finish closing, so stop listening to it.
    socket.onopen = socket.onmessage = socket.onclose = null;
    socket.close();
    this.handleClose();
  }

  destroy(): void {
    const { doc, awareness } = this.options;
    this.stopped = true;
    clearTimeout(this.retryTimer);
    clearTimeout(this.silenceTimer);
    doc.off('update', this.handleDocUpdate);
    awareness.off('update', this.handleAwarenessUpdate);
    this.socket?.close(1000);
  }

  private connect(): void {
    const socket = takeSocket(this.options.url);
    socket.binaryType = 'arraybuffer';
    this.socket = socket;
    this.options.onStatus?.('connecting');

    const authenticate = () =>
      this.send(MessageType.Authenticate, (encoder) =>
        encoding.writeVarString(encoder, this.options.token),
      );
    if (socket.readyState === WebSocket.OPEN) authenticate();
    else socket.onopen = authenticate;
    socket.onmessage = (event) => {
      this.expectHeartbeat();
      this.receive(new Uint8Array(event.data as ArrayBuffer));
    };
    socket.onclose = (event) => this.handleClose(event.code);
    this.expectHeartbeat();
  }

  private expectHeartbeat(): void {
    clearTimeout(this.silenceTimer);
    this.silenceTimer = setTimeout(() => this.dropConnection(), SILENCE_LIMIT_MS);
  }

  private handleClose(code?: number): void {
    const { awareness, doc, onStatus } = this.options;
    this.socket = null;
    this.ready = false;
    clearTimeout(this.silenceTimer);
    if (this.stopped) return;

    // We cannot know who is still there, so stop showing their cursors.
    const others = [...awareness.getStates().keys()].filter((id) => id !== doc.clientID);
    removeAwarenessStates(awareness, others, this);

    if (code === CloseCode.Unauthenticated || code === CloseCode.Forbidden) {
      this.stopped = true;
      onStatus?.('denied');
      return;
    }
    onStatus?.('offline');
    // The random part keeps everyone from reconnecting at the same instant after a restart.
    const wait = Math.min(FIRST_RETRY_MS * 2 ** this.attempts++, SLOWEST_RETRY_MS);
    this.retryTimer = setTimeout(() => this.connect(), wait * (0.5 + Math.random() / 2));
  }

  private receive(data: Uint8Array<ArrayBuffer>): void {
    const { doc, awareness, onRole, onSynced, onCommentsChanged, onAiJobsChanged } = this.options;
    const decoder = decoding.createDecoder(data);
    switch (decoding.readVarUint(decoder)) {
      case MessageType.Role: {
        onRole?.(roleSchema.parse(decoding.readVarString(decoder)));
        if (!this.ready) this.startSync();
        return;
      }
      case MessageType.Sync: {
        const reply = encoding.createEncoder();
        encoding.writeVarUint(reply, MessageType.Sync);
        const headerLength = encoding.length(reply);
        const kind = readSyncMessage(decoder, reply, doc, this);
        if (encoding.length(reply) > headerLength) this.socket?.send(encoding.toUint8Array(reply));
        if (kind === messageYjsSyncStep2) onSynced?.();
        return;
      }
      case MessageType.Awareness:
        applyAwarenessUpdate(awareness, decoding.readVarUint8Array(decoder), this);
        return;
      case MessageType.CommentsChanged:
        onCommentsChanged?.();
        return;
      case MessageType.AiJobsChanged:
        onAiJobsChanged?.();
        return;
      case MessageType.Compressed:
        void this.receiveCompressed(data.subarray(1));
    }
  }

  /** Messages that arrive meanwhile are handled first. Yjs accepts edits in any order. */
  private async receiveCompressed(data: Uint8Array<ArrayBuffer>): Promise<void> {
    const message = await gunzip(data);
    if (!this.stopped) this.receive(message);
  }

  /** The server sends our role first, which means it has accepted us. */
  private startSync(): void {
    const { doc, awareness, onStatus } = this.options;
    this.ready = true;
    this.attempts = 0;
    onStatus?.('online');
    this.send(MessageType.Sync, (encoder) => writeSyncStep1(encoder, doc));
    if (awareness.getLocalState()) this.sendAwareness([doc.clientID]);
  }

  private readonly handleDocUpdate = (update: Uint8Array, origin: unknown) => {
    if (origin === this || !this.ready) return;
    this.send(MessageType.Sync, (encoder) => writeUpdate(encoder, update));
  };

  private readonly handleAwarenessUpdate = (
    change: { added: number[]; updated: number[]; removed: number[] },
    origin: unknown,
  ) => {
    if (origin === this || !this.ready) return;
    this.sendAwareness([...change.added, ...change.updated, ...change.removed]);
  };

  private sendAwareness(clientIds: number[]): void {
    const update = encodeAwarenessUpdate(this.options.awareness, clientIds);
    this.send(MessageType.Awareness, (encoder) => encoding.writeVarUint8Array(encoder, update));
  }

  private send(type: number, write: (encoder: encoding.Encoder) => void): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, type);
    write(encoder);
    this.socket.send(encoding.toUint8Array(encoder));
  }
}
