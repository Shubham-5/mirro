import type { NotificationKind } from '@mirro/contracts';

export const REFRESH_INTERVAL_MS = 30_000;

export const KIND_TEXT: Record<NotificationKind, string> = {
  mention: 'mentioned you on',
  reply: 'replied on',
};
