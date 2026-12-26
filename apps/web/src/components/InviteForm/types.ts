import type { Role } from '@mirro/contracts';

/** Resolves to false when the invitation failed. */
export type InviteFormProps = { onInvite: (email: string, role: Role) => Promise<boolean> };
