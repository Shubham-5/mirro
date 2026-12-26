import type { Role } from '@mirro/contracts';

export const INVITE_ROLES = [
  'viewer',
  'commenter',
  'editor',
  'owner',
] as const satisfies readonly Role[];
