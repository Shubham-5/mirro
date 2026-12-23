import { randomBytes } from 'node:crypto';
import { strongestRole, type Role } from '@mirro/contracts';
import { findBoardRole } from '@mirro/db';
import { BoardEvent, publishBoardEvent } from '@mirro/server-kit';
import type { AppDependencies } from '../app';
import { findUserByEmail } from '../repositories/user.repository';
import { notFound } from '../errors/http-error';
import {
  findShareLink,
  insertShareLink,
  removeBoardMember,
  removeShareLink,
  selectBoardMembers,
  selectShareLinks,
  upsertBoardMember,
} from '../repositories/sharing.repository';

type Dependencies = Pick<AppDependencies, 'db' | 'redis'>;

export function createShareLink({ db }: Dependencies, boardId: string, role: Role) {
  // 192 random bits: the link itself is the secret, so it must be impossible to guess.
  return insertShareLink(db, boardId, randomBytes(24).toString('base64url'), role);
}

export const listShareLinks = ({ db }: Dependencies, boardId: string) =>
  selectShareLinks(db, boardId);

export const deleteShareLink = ({ db }: Dependencies, boardId: string, linkId: string) =>
  removeShareLink(db, boardId, linkId);

export const listMembers = ({ db }: Dependencies, boardId: string) =>
  selectBoardMembers(db, boardId);

/** Opening a link can only raise someone's role. An owner opening a viewer link stays owner. */
export async function acceptShareLink({ db, redis }: Dependencies, token: string, userId: string) {
  const link = await findShareLink(db, token);
  if (!link) throw notFound('Share link');

  const current = await findBoardRole(db, link.boardId, userId);
  const role = strongestRole([current, link.role])!;
  if (role !== current) {
    await upsertBoardMember(db, link.boardId, userId, role);
    await publishBoardEvent(redis, BoardEvent.AccessChanged, link.boardId);
  }
  return { boardId: link.boardId, role };
}

export async function setMember(
  { db, redis }: Dependencies,
  boardId: string,
  email: string,
  role: Role,
) {
  const user = await findUserByEmail(db, email);
  if (!user) throw notFound('User');
  await upsertBoardMember(db, boardId, user.id, role);
  await publishBoardEvent(redis, BoardEvent.AccessChanged, boardId);
}

export async function removeMember({ db, redis }: Dependencies, boardId: string, userId: string) {
  await removeBoardMember(db, boardId, userId);
  await publishBoardEvent(redis, BoardEvent.AccessChanged, boardId);
}
