import { randomUUID } from 'node:crypto';
import { ROLES, type Role } from '@mirro/contracts';
import type { AppDependencies } from '../app';
import { EVAL_TOKEN_LIFETIME, NO_PASSWORD } from '../constants/auth';
import { insertUser } from '../repositories/user.repository';
import { insertBoard } from '../repositories/board.repository';
import { upsertBoardMember } from '../repositories/sharing.repository';
import { insertWorkspace } from '../repositories/workspace.repository';

/** A fresh board with one user for each role. */
export async function createEvalSession({ db, tokens }: Pick<AppDependencies, 'db' | 'tokens'>) {
  const { boardId, userIds } = await db.transaction(async (tx) => {
    const userIds = {} as Record<Role, string>;
    for (const role of ROLES) {
      const user = await insertUser(tx, {
        name: `Eval ${role}`,
        email: `eval-${role}-${randomUUID()}@example.com`,
        passwordHash: NO_PASSWORD,
      });
      userIds[role] = user!.id;
    }
    const workspace = await insertWorkspace(tx, 'Evaluation', userIds.owner);
    const board = await insertBoard(tx, workspace.id, 'Evaluation board');
    for (const role of ROLES) await upsertBoardMember(tx, board.id, userIds[role], role);
    return { boardId: board.id, userIds };
  });

  const tokenFor = (role: Role) => tokens.sign(userIds[role], EVAL_TOKEN_LIFETIME);
  return {
    board_id: boardId,
    owner_token: await tokenFor('owner'),
    editor_token: await tokenFor('editor'),
    commenter_token: await tokenFor('commenter'),
    viewer_token: await tokenFor('viewer'),
  };
}
