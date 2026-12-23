import { z } from 'zod';

/** `mention`: someone wrote your name. `reply`: someone answered where you commented before. */
export const NOTIFICATION_KINDS = ['mention', 'reply'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const NOTIFICATIONS_SHOWN = 50;

export const markNotificationsReadSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(NOTIFICATIONS_SHOWN),
});

export type NotificationSummary = {
  id: string;
  kind: NotificationKind;
  boardId: string;
  boardTitle: string;
  objectId: string;
  text: string;
  authorName: string;
  createdAt: string;
  read: boolean;
};
