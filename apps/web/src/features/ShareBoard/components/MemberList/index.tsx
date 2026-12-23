import { removeMember } from '@/endpoints/sharing';
import type { MemberListProps } from '../../types';

export function MemberList({ boardId, members, attempt }: MemberListProps) {
  return (
    <ul className="mt-3 space-y-1 text-sm">
      {members.map((member) => (
        <li key={member.userId} className="flex items-center justify-between gap-2">
          <span className="truncate">{member.name}</span>
          <span className="flex gap-3 text-muted">
            {member.role}
            <button
              type="button"
              className="hover:text-red-700"
              onClick={() => attempt(() => removeMember(boardId, member.userId))}
            >
              Remove
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}
