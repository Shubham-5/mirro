import type { Member } from '@mirro/contracts';

export type MemberListProps = { members: Member[]; onRemove: (userId: string) => void };
