import { MessageCircle } from 'lucide-react';
import { useEffect, useReducer } from 'react';
import { useBoard, useBoardUi } from '../../../../hooks/useBoard';
import { toScreen } from '../../../../utils/camera';
import type { CommentBadgesProps } from '../../types';

/** A small counter on the corner of every object that has comments. */
export function CommentBadges({ comments }: CommentBadgesProps) {
  const session = useBoard();
  const camera = useBoardUi((ui) => ui.camera);
  const [, followObjects] = useReducer((count: number) => count + 1, 0);
  const hasComments = comments.length > 0;

  useEffect(
    () => (hasComments ? session.scene.subscribe(followObjects) : undefined),
    [session, hasComments],
  );

  const counts = new Map<string, number>();
  for (const { objectId } of comments) counts.set(objectId, (counts.get(objectId) ?? 0) + 1);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {[...counts].map(([objectId, count]) => {
        const object = session.scene.get(objectId);
        if (!object) return null;
        const bounds = session.scene.boundsFor(object);
        const { x, y } = toScreen(camera, { x: bounds.x + bounds.w, y: bounds.y });
        return (
          <button
            key={objectId}
            type="button"
            aria-label={`${count} ${count === 1 ? 'comment' : 'comments'} on ${object.text || object.type}`}
            onClick={() => session.openComments(objectId)}
            className="pointer-events-auto absolute -top-4 -left-3 flex items-center gap-1 rounded-full border-2 border-white bg-accent px-2 py-0.5 text-xs font-bold text-white shadow"
            style={{ transform: `translate(${x}px, ${y}px)` }}
          >
            <MessageCircle size={13} aria-hidden />
            {count}
          </button>
        );
      })}
    </div>
  );
}
