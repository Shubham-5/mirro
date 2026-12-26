import { EARLY_SOCKET_LIMIT_MS } from './constants';

const BOARD_PATH = /^\/board\/([^/]+)/;

let early: { url: string; socket: WebSocket; openedAt: number } | null = null;

export const syncUrl = (boardId: string) =>
  `${window.location.origin.replace(/^http/, 'ws')}/sync/${boardId}`;

/**
 * Connecting takes several round trips. When the page starts on a board, this begins them while
 * the profile is still loading. Nothing is sent until the board takes the socket over.
 */
export function openEarlySocket(): void {
  const boardId = BOARD_PATH.exec(window.location.pathname)?.[1];
  if (!boardId) return;
  const url = syncUrl(boardId);
  early = { url, socket: new WebSocket(url), openedAt: Date.now() };
}

/** Returns the socket opened early if it is still good, otherwise a new one. */
export function takeSocket(url: string): WebSocket {
  const found = early;
  early = null;
  if (found?.url === url && isUsable(found)) return found.socket;
  found?.socket.close();
  return new WebSocket(url);
}

/** The server gives up on a socket that stays silent, so an old one may be about to close. */
const isUsable = ({ socket, openedAt }: { socket: WebSocket; openedAt: number }) =>
  socket.readyState <= WebSocket.OPEN && Date.now() - openedAt < EARLY_SOCKET_LIMIT_MS;
