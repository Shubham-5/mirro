import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { KIND_TEXT } from '../../constants';
import type { NotificationListProps } from '../../types';

export function NotificationList({ notifications, newIds, onOpen }: NotificationListProps) {
  const panel = useRef<HTMLDivElement>(null);
  // Focus inside the list lets a click anywhere else, which takes it away, close the list.
  useEffect(() => panel.current?.focus(), []);

  return (
    <div
      ref={panel}
      tabIndex={-1}
      className="fixed inset-x-3 top-18 z-20 max-h-96 overflow-y-auto sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-3 sm:w-80 rounded-lg border border-line bg-white p-2 shadow-lg outline-none"
    >
      {notifications.length === 0 ? (
        <p className="px-3 py-6 text-center text-sm text-muted">
          Mentions and replies to your comments appear here.
        </p>
      ) : (
        <ul aria-label="Notifications" className="space-y-1">
          {notifications.map((item) => (
            <li key={item.id}>
              <Link
                to={`/board/${item.boardId}?object=${encodeURIComponent(item.objectId)}`}
                onClick={onOpen}
                className={`block rounded-md px-3 py-2 text-sm hover:bg-paper ${newIds.has(item.id) ? 'bg-accent/10' : ''}`}
              >
                <span className="font-semibold">{item.authorName}</span> {KIND_TEXT[item.kind]}{' '}
                <span className="font-semibold">{item.boardTitle}</span>
                <span className="line-clamp-2 break-words text-muted">{item.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
