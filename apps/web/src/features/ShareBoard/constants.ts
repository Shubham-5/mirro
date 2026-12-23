import type { Role } from '@mirro/contracts';

/** Ownership is given to a named person, never to whoever holds a link. */
export const LINK_ROLES = ['viewer', 'commenter', 'editor'] as const satisfies readonly Role[];

export const INVITE_ROLES = [...LINK_ROLES, 'owner'] as const satisfies readonly Role[];
