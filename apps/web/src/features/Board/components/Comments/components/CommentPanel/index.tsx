import { can, type BoardPerson } from '@mirro/contracts';
import { Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorText } from '@/components/ErrorText';
import { createComment, deleteComment, getPeople, resolveComments } from '@/endpoints/comments';
import { useBoard, useBoardUi } from '../../../../hooks/useBoard';
import type { CommentPanelProps } from '../../types';
import { CommentForm } from '../CommentForm';
import { CommentItem } from '../CommentItem';

/** The conversation about one object. */
export function CommentPanel({ boardId, userId, objectId, comments }: CommentPanelProps) {
  const session = useBoard();
  const role = useBoardUi((ui) => ui.role);
  const [people, setPeople] = useState<BoardPerson[]>([]);
  const [error, setError] = useState<string | null>(null);
  const canComment = can(role, 'board:comment');

  useEffect(() => {
    getPeople(boardId).then(
      (result) => setPeople(result.people),
      (problem: Error) => setError(problem.message),
    );
  }, [boardId]);

  async function attempt(action: () => Promise<unknown>): Promise<boolean> {
    setError(null);
    try {
      await action();
      session.reloadComments();
      return true;
    } catch (problem) {
      setError((problem as Error).message);
      return false;
    }
  }

  const resolve = async () => {
    if (await attempt(() => resolveComments(boardId, objectId))) session.closeComments();
  };

  return (
    <aside
      aria-label="Comments"
      className="absolute inset-x-3 bottom-20 z-10 flex max-h-[60dvh] flex-col gap-3 rounded-lg border border-line bg-white p-4 shadow-md sm:top-20 sm:bottom-auto sm:left-auto sm:max-h-[calc(100dvh-10rem)] sm:w-80"
    >
      <div className="flex items-center gap-3">
        <h2 className="flex-1 font-bold">Comments</h2>
        {canComment && comments.length > 0 && (
          <button
            type="button"
            onClick={resolve}
            className="flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            <Check size={15} aria-hidden /> Resolve
          </button>
        )}
        <button type="button" aria-label="Close comments" onClick={() => session.closeComments()}>
          <X size={18} aria-hidden />
        </button>
      </div>
      {comments.length > 0 && (
        <ul className="min-h-0 space-y-3 overflow-y-auto">
          {comments.map((comment) => {
            const mayDelete =
              can(role, 'board:manage') || (canComment && comment.author.id === userId);
            return (
              <CommentItem
                key={comment.id}
                comment={comment}
                people={people}
                onDelete={
                  mayDelete ? () => void attempt(() => deleteComment(boardId, comment.id)) : null
                }
              />
            );
          })}
        </ul>
      )}
      <ErrorText>{error}</ErrorText>
      {canComment && (
        <CommentForm
          people={people.filter((person) => person.id !== userId)}
          onSend={(text, mentions) =>
            attempt(() => createComment(boardId, { objectId, text, mentions }))
          }
        />
      )}
    </aside>
  );
}
