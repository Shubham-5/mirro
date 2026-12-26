import { can, type Action, type Role } from '@mirro/contracts';
import type { Database } from '@mirro/db';
import { BoardEvent, publishBoardEvent } from '@mirro/server-kit';
import type { AppDependencies } from '../app';
import { conflict, forbidden, notFound } from '../errors/http-error';
import { findUserByEmail } from '../repositories/user.repository';
import {
  findWorkspaceRole,
  lockWorkspace,
  removeWorkspaceMember,
  selectWorkspaceBoardIds,
  selectWorkspaceMembers,
  upsertWorkspaceMember,
} from '../repositories/workspace-member.repository';

type Dependencies = Pick<AppDependencies, 'db' | 'redis'>;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** A workspace role counts on every board in it, so it is checked with the same rule. */
export async function requireWorkspaceRole(
  db: Pick<Database, 'select'>,
  workspaceId: string,
  userId: string,
  action: Action,
): Promise<Role> {
  const role = await findWorkspaceRole(db, workspaceId, userId);
  // People outside the workspace learn nothing, not even that it exists.
  if (!role) throw notFound('Workspace');
  if (!can(role, action)) throw forbidden();
  return role;
}

export async function listWorkspaceMembers(
  { db }: Dependencies,
  workspaceId: string,
  userId: string,
) {
  await requireWorkspaceRole(db, workspaceId, userId, 'board:manage');
  return selectWorkspaceMembers(db, workspaceId);
}

export async function setWorkspaceMember(
  deps: Dependencies,
  workspaceId: string,
  ownerId: string,
  email: string,
  role: Role,
) {
  await changeMembers(deps, workspaceId, ownerId, async (tx) => {
    const user = await findUserByEmail(tx, email);
    if (!user) throw notFound('User');
    await upsertWorkspaceMember(tx, workspaceId, user.id, role);
  });
}

export async function deleteWorkspaceMember(
  deps: Dependencies,
  workspaceId: string,
  ownerId: string,
  memberId: string,
) {
  await changeMembers(deps, workspaceId, ownerId, (tx) =>
    removeWorkspaceMember(tx, workspaceId, memberId),
  );
}

async function changeMembers(
  { db, redis }: Dependencies,
  workspaceId: string,
  ownerId: string,
  change: (tx: Transaction) => Promise<void>,
) {
  await db.transaction(async (tx) => {
    // One change at a time. Otherwise two owners could remove each other at the same moment.
    await lockWorkspace(tx, workspaceId);
    await requireWorkspaceRole(tx, workspaceId, ownerId, 'board:manage');
    await change(tx);
    const members = await selectWorkspaceMembers(tx, workspaceId);
    if (!members.some((member) => member.role === 'owner')) {
      throw conflict('A workspace needs at least one owner');
    }
  });
  // Open boards must check again who may do what.
  const boardIds = await selectWorkspaceBoardIds(db, workspaceId);
  await Promise.all(
    boardIds.map((boardId) => publishBoardEvent(redis, BoardEvent.AccessChanged, boardId)),
  );
}
