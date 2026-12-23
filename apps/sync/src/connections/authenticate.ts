import { CloseCode, MessageType, type Role } from '@mirro/contracts';
import { findBoardRole } from '@mirro/db';
import * as decoding from 'lib0/decoding';
import type { RawData, WebSocket } from 'ws';
import type { SyncDependencies } from '../app';

const AUTH_TIMEOUT_MS = 10_000;

export type Identity = { userId: string; role: Role };

/**
 * Waits for the first message, which must carry the login token. The token is not in the address
 * because addresses end up in server logs. Closes the socket and returns null when refused.
 */
export async function authenticate(
  webSocket: WebSocket,
  boardId: string,
  { db, tokens }: Pick<SyncDependencies, 'db' | 'tokens'>,
): Promise<Identity | null> {
  const token = await firstMessageToken(webSocket);
  const userId = token ? await tokens.verify(token) : null;
  if (!userId) {
    webSocket.close(CloseCode.Unauthenticated);
    return null;
  }
  const role = await findBoardRole(db, boardId, userId);
  if (!role) {
    webSocket.close(CloseCode.Forbidden);
    return null;
  }
  return { userId, role };
}

function firstMessageToken(webSocket: WebSocket): Promise<string | null> {
  return new Promise((resolve) => {
    const finish = (token: string | null) => {
      clearTimeout(timer);
      webSocket.off('message', onMessage);
      webSocket.off('close', onClose);
      resolve(token);
    };
    const onMessage = (data: RawData) => finish(readToken(data as Buffer));
    const onClose = () => finish(null);
    const timer = setTimeout(() => finish(null), AUTH_TIMEOUT_MS);
    webSocket.on('message', onMessage);
    webSocket.on('close', onClose);
  });
}

function readToken(data: Buffer): string | null {
  try {
    const decoder = decoding.createDecoder(data);
    if (decoding.readVarUint(decoder) !== MessageType.Authenticate) return null;
    return decoding.readVarString(decoder);
  } catch {
    return null;
  }
}
