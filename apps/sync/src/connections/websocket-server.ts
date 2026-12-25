import type { Server } from 'node:http';
import { HEARTBEAT_INTERVAL_MS, MessageType, SILENCE_LIMIT_MS } from '@mirro/contracts';
import type { FastifyBaseLogger } from 'fastify';
import { WebSocketServer, type WebSocket } from 'ws';
import type { SyncDependencies } from '../app';
import type { RoomRegistry } from '../rooms/room-registry';
import { authenticate } from './authenticate';
import { ClientConnection } from './client-connection';

const PATH = /^\/sync\/([0-9a-f-]{36})$/i;
const MAX_MESSAGE_BYTES = 20 * 1024 * 1024;
const HEARTBEAT_MESSAGE = Uint8Array.of(MessageType.Heartbeat);

export function attachWebSockets(
  httpServer: Server,
  deps: SyncDependencies,
  rooms: RoomRegistry,
  log: FastifyBaseLogger,
) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

  httpServer.on('upgrade', (request, socket, head) => {
    const boardId = PATH.exec((request.url ?? '').split('?')[0]!)?.[1];
    if (!boardId) return socket.destroy();
    sockets.handleUpgrade(request, socket, head, (webSocket) => {
      webSocket.on('error', (error) => log.warn(error, 'WebSocket failed'));
      accept(webSocket, boardId).catch((error) => {
        log.error({ error, boardId }, 'Could not open connection');
        webSocket.close(1011);
      });
    });
  });

  async function accept(webSocket: WebSocket, boardId: string) {
    const identity = await authenticate(webSocket, boardId, deps);
    if (!identity) return;
    const lease = await rooms.acquire(boardId);
    // The browser may have left while the board was loading.
    if (webSocket.readyState !== webSocket.OPEN) return lease.release();
    new ClientConnection(webSocket, lease, identity).start();
  }

  const stopHeartbeat = startHeartbeat(sockets);
  return {
    close() {
      stopHeartbeat();
      // 1012 means "service restart". Browsers reconnect by themselves.
      for (const webSocket of sockets.clients) webSocket.close(1012);
      sockets.close();
    },
  };
}

/**
 * A laptop that goes to sleep never says goodbye; unanswered pings reveal it to us. Browsers hide
 * pings from the page, so a normal message is sent as well for the client's own check.
 */
function startHeartbeat(sockets: WebSocketServer) {
  const lastPong = new WeakMap<WebSocket, number>();
  const timer = setInterval(() => {
    for (const webSocket of sockets.clients) {
      if (!lastPong.has(webSocket)) {
        lastPong.set(webSocket, Date.now());
        webSocket.on('pong', () => lastPong.set(webSocket, Date.now()));
      }
      if (Date.now() - lastPong.get(webSocket)! > SILENCE_LIMIT_MS) {
        webSocket.terminate();
        continue;
      }
      webSocket.ping();
      webSocket.send(HEARTBEAT_MESSAGE);
    }
  }, HEARTBEAT_INTERVAL_MS);
  return () => clearInterval(timer);
}
