import { can, type BoardSummary } from '@mirro/contracts';
import type { AppDependencies } from '../app';
import { forbidden, notFound } from '../errors/http-error';
import { insertBoard } from '../repositories/board.repository';
import {
  findWorkspaceRole,
  insertWorkspace,
  selectWorkspaces,
} from '../repositories/workspace.repository';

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
  const role = await findWorkspaceRole(db, workspaceId, userId);
  if (!role) throw notFound('Workspace');
  if (!can(role, 'board:edit')) throw forbidden();
  return { ...(await insertBoard(db, workspaceId, title)), role };
}
