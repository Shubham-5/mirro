import { findVersion, insertVersion, selectVersions } from '@mirro/db';
import type { AppDependencies } from '../app';
import { notFound } from '../errors/http-error';

type Dependencies = Pick<AppDependencies, 'db' | 'sync'>;

export const listVersions = ({ db }: Dependencies, boardId: string) => selectVersions(db, boardId);

export async function getVersion({ db }: Dependencies, boardId: string, versionId: string) {
  const version = await findVersion(db, boardId, versionId);
  if (!version) throw notFound('Version');
  return version;
}

/** Saves the board as it is right now under a name. */
export async function createVersion(
  { db, sync }: Dependencies,
  boardId: string,
  name: string,
  userId: string,
) {
  const live = await sync.listObjects(boardId);
  const id = await insertVersion(db, boardId, { name, createdBy: userId, objects: live.objects });
  return { id };
}

/** The sync server does the work, because restoring is an edit to the live document. */
export const restoreVersion = (
  { sync }: Dependencies,
  boardId: string,
  versionId: string,
  userId: string,
) => sync.restoreVersion(boardId, versionId, userId);
