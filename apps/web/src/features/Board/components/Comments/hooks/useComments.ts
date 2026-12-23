import type { CommentSummary } from '@mirro/contracts';
import { useEffect, useState } from 'react';
import { getComments } from '@/endpoints/comments';
import { useBoardUi } from '../../../hooks/useBoard';

/** All open comments on the board, loaded again whenever the server says they changed. */
export function useComments(boardId: string): CommentSummary[] {
  const version = useBoardUi((ui) => ui.commentsVersion);
  const [comments, setComments] = useState<CommentSummary[]>([]);

  useEffect(() => {
    // Zero means not connected yet. Connecting raises it.
    if (version === 0) return;
    // An answer to an earlier request must not replace a newer one.
    let outdated = false;
    getComments(boardId).then(
      (result) => {
        if (!outdated) setComments(result.comments);
      },
      // Keep showing what we have. The next change or reconnect tries again.
      () => {},
    );
    return () => {
      outdated = true;
    };
  }, [boardId, version]);

  return comments;
}
