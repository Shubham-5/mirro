import { createHash } from 'node:crypto';
import type { BoardObject, CreateObjectInput, PatchObjectInput } from '@mirro/contracts';
import { HttpError } from '../errors/http-error';

export type ObjectService = ReturnType<typeof createObjectService>;

/**
 * Object edits made over HTTP are carried out by the sync server, on the same live document the
 * browsers use. The API never touches board content itself.
 */
export function createObjectService(urls: string[], secret: string) {
  /** Same board, same server: a read that follows a write is guaranteed to see it. */
  const serverFor = (boardId: string) => {
    const hash = createHash('sha1').update(boardId).digest().readUInt32BE(0);
    return urls[hash % urls.length]!;
  };

  async function call<T>(method: string, boardId: string, path: string, body?: unknown) {
    const url = `${serverFor(boardId)}/internal/boards/${boardId}${path}`;
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          'x-internal-secret': secret,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new HttpError(503, 'The realtime server is not reachable, please try again');
    }
    if (response.ok) return (await response.json()) as T;
    if (response.status === 404) {
      const { error } = (await response.json()) as { error: string };
      throw new HttpError(404, error);
    }
    throw new HttpError(503, 'The realtime server could not save this change, please try again');
  }

  return {
    listObjects: (boardId: string) => call<{ objects: BoardObject[] }>('GET', boardId, '/objects'),
    createObject: (boardId: string, input: CreateObjectInput) =>
      call<{ id: string }>('POST', boardId, '/objects', input),
    updateObject: (boardId: string, objectId: string, patch: PatchObjectInput) =>
      call<BoardObject>('PATCH', boardId, `/objects/${encodeURIComponent(objectId)}`, patch),
    deleteObject: (boardId: string, objectId: string) =>
      call<{ id: string }>('DELETE', boardId, `/objects/${encodeURIComponent(objectId)}`),
    restoreVersion: (boardId: string, versionId: string, userId: string) =>
      call<{ restored: string }>('POST', boardId, `/versions/${versionId}/restore`, { userId }),
  };
}
