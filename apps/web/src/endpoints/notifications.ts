import type { NotificationSummary } from '@mirro/contracts';
import { apiCall } from '@/utils/apiCall';

export const getNotifications = () =>
  apiCall<{ notifications: NotificationSummary[] }>('GET', '/notifications');

export const markNotificationsRead = (ids: string[]) =>
  apiCall<void>('POST', '/notifications/read', { ids });
