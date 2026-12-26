import { z } from 'zod';
import { roleSchema, type Role } from '../roles';
import { plainText } from './text';

const title = plainText(120);

export const createWorkspaceSchema = z.object({ name: title });
export const createBoardSchema = z.object({ title });
export const renameBoardSchema = z.object({ title });

/** Ownership is given to a named person, never to whoever holds a link. */
const grantableRole = roleSchema.exclude(['owner']);
export const createShareLinkSchema = z.object({ role: grantableRole });
export const setMemberSchema = z.object({ email: z.email().toLowerCase(), role: roleSchema });

export type WorkspaceSummary = { id: string; name: string; role: Role };
export type BoardSummary = {
  id: string;
  workspaceId: string;
  title: string;
  role: Role;
  updatedAt: string;
};
export type ShareLink = { id: string; token: string; role: Role; createdAt: string };
/** Someone with a role on a board or in a workspace. */
export type Member = { userId: string; name: string; email: string; role: Role };
