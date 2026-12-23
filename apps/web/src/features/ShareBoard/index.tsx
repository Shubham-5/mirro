import type { BoardMember, ShareLink } from '@mirro/contracts';
import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorText } from '@/components/ErrorText';
import { getMembers, getShareLinks } from '@/endpoints/sharing';
import { InviteForm } from './components/InviteForm';
import { MemberList } from './components/MemberList';
import { ShareLinks } from './components/ShareLinks';
import type { Attempt, ShareBoardProps } from './types';

export function ShareBoard({ boardId, onClose }: ShareBoardProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [members, setMembers] = useState<BoardMember[]>([]);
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
      } catch (problem) {
        setError((problem as Error).message);
      }
    },
    [boardId],
  );

  useEffect(() => {
    dialog.current?.showModal();
    void attempt(async () => {});
  }, [attempt]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="share-title"
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-lg p-5 shadow-xl backdrop:bg-ink/30"
    >
      <div className="flex items-center justify-between">
        <h2 id="share-title" className="text-lg font-bold">
          Share board
        </h2>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
          <X size={18} aria-hidden />
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
      <InviteForm boardId={boardId} attempt={attempt} />
      <MemberList boardId={boardId} members={members} attempt={attempt} />
      <ShareLinks boardId={boardId} links={links} attempt={attempt} />
    </dialog>
  );
}
