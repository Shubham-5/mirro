import { Bell } from 'lucide-react';
import { useState } from 'react';
import { NotificationList } from './components/NotificationList';
import { useNotifications } from './hooks/useNotifications';
import type { NotificationsProps } from './types';

export function Notifications({ refreshKey = 0 }: NotificationsProps) {
  const { notifications, markAllRead } = useNotifications(refreshKey);
  const [open, setOpen] = useState(false);
  const [newIds, setNewIds] = useState<ReadonlySet<string>>(new Set());
  const unread = notifications.filter((item) => !item.read).length;

  function toggle() {
    if (!open) setNewIds(new Set(markAllRead()));
    setOpen(!open);
  }

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        title="Notifications"
        onClick={toggle}
        className="relative rounded-md p-2 hover:bg-paper"
      >
        <Bell size={18} aria-hidden />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 min-w-4.5 rounded-full bg-red-700 px-1 text-center text-xs font-bold text-white"
          >
            {unread}
          </span>
        )}
      </button>
      {open && (
        <NotificationList
          notifications={notifications}
          newIds={newIds}
          onOpen={() => setOpen(false)}
        />
      )}
    </div>
  );
}
