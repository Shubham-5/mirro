import type { NotificationSummary } from '@mirro/contracts';

export type NotificationsProps = {
  /** Loads again when this changes. Boards raise it when their comments change. */
  refreshKey?: number;
};

export type NotificationListProps = {
  notifications: NotificationSummary[];
  /** The ones that were unread when the list was opened. */
  newIds: ReadonlySet<string>;
  onOpen: () => void;
};
