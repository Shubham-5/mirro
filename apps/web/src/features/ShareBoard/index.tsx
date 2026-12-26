import type { Member, ShareLink } from '@mirro/contracts';
import { useCallback, useEffect, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { ErrorText } from '@/components/ErrorText';
import { InviteForm } from '@/components/InviteForm';
import { MemberList } from '@/components/MemberList';
import { getMembers, getShareLinks, removeMember, setMember } from '@/endpoints/sharing';
import { ShareLinks } from './components/ShareLinks';
import type { Attempt, ShareBoardProps } from './types';

export function ShareBoard({ boardId, onClose }: ShareBoardProps) {
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);

  const attempt = useCallback<Attempt>(
    async (action) => {
      setError(null);
      try {
        await action();
        const [linkList, memberList] = await Promise.all([
          getShareLinks(boardId),
          getMembers(boardId),
        ]);
        setLinks(linkList.links);
        setMembers(memberList.members);
        return true;
      } catch (problem) {
        setError((problem as Error).message);
        return false;
      }
    },
    [boardId],
  );

  useEffect(() => {
    void attempt(async () => {});
  }, [attempt]);

  return (
    <Dialog title="Share board" onClose={onClose}>
      <ErrorText>{error}</ErrorText>
      <InviteForm onInvite={(email, role) => attempt(() => setMember(boardId, email, role))} />
      <MemberList
        members={members}
        onRemove={(userId) => attempt(() => removeMember(boardId, userId))}
      />
      <ShareLinks boardId={boardId} links={links} attempt={attempt} />
    </Dialog>
  );
}
