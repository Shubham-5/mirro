import { z } from 'zod';

/** Ordered from weakest to strongest. The order is what makes roles comparable. */
export const ROLES = ['viewer', 'commenter', 'editor', 'owner'] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

/** The weakest role allowed to perform each action. */
const MINIMUM_ROLE = {
  'board:view': 'viewer',
  'board:comment': 'commenter',
  'board:edit': 'editor',
  'board:manage': 'owner',
} as const satisfies Record<string, Role>;

export type Action = keyof typeof MINIMUM_ROLE;

const rank = (role: Role) => ROLES.indexOf(role);

/** The single permission rule used by the API, the sync server and the UI. */
export function can(role: Role | null | undefined, action: Action): boolean {
  return role != null && rank(role) >= rank(MINIMUM_ROLE[action]);
}

/** Someone can hold a role through the workspace and through the board; the stronger one wins. */
export function strongestRole(roles: Array<Role | null | undefined>): Role | null {
  return roles.reduce<Role | null>((best, role) => {
    if (role == null) return best;
    return best === null || rank(role) > rank(best) ? role : best;
  }, null);
}
