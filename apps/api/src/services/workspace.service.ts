import type { BoardSummary } from '@mirro/contracts';
import type { AppDependencies } from '../app';
import { insertBoard } from '../repositories/board.repository';
import { insertWorkspace, selectWorkspaces } from '../repositories/workspace.repository';
import { requireWorkspaceRole } from './workspace-member.service';

type Dependencies = Pick<AppDependencies, 'db'>;

export const listWorkspaces = ({ db }: Dependencies, userId: string) =>
  selectWorkspaces(db, userId);

/** Whoever creates a workspace owns it. */
export const createWorkspace = ({ db }: Dependencies, name: string, userId: string) =>
  db.transaction((tx) => insertWorkspace(tx, name, userId));

export async function createBoard(
  { db }: Dependencies,
  workspaceId: string,
  title: string,
  userId: string,
): Promise<BoardSummary> {
  const role = await requireWorkspaceRole(db, workspaceId, userId, 'board:edit');
  return { ...(await insertBoard(db, workspaceId, title)), role };
}
