import { useBoardUi } from '../../hooks/useBoard';
import { CommentBadges } from './components/CommentBadges';
import { CommentPanel } from './components/CommentPanel';
import { useComments } from './hooks/useComments';
import type { CommentsProps } from './types';

export function Comments({ boardId, userId }: CommentsProps) {
  const comments = useComments(boardId);
  const objectId = useBoardUi((ui) => ui.commentingOn);
  return (
    <>
      <CommentBadges comments={comments} />
      {objectId && (
        <CommentPanel
          // A new object starts with an empty text box.
          key={objectId}
          boardId={boardId}
          userId={userId}
          objectId={objectId}
          comments={comments.filter((comment) => comment.objectId === objectId)}
        />
      )}
    </>
  );
}
