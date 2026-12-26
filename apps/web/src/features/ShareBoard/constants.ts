import type { Role } from '@mirro/contracts';

/** Ownership is given to a named person, never to whoever holds a link. */
export const LINK_ROLES = ['viewer', 'commenter', 'editor'] as const satisfies readonly Role[];
