import type { NotificationSummary } from '@mirro/contracts';
import { useCallback, useEffect, useState } from 'react';
import { getNotifications, markNotificationsRead } from '@/endpoints/notifications';
import { REFRESH_INTERVAL_MS } from '../constants';

/**
 * Loads right away for news on the open board (`refreshKey`), and every 30 seconds for all other
 * boards. A dedicated live channel per user would not be worth its complexity here.
 */
export function useNotifications(refreshKey: number) {
  const [notifications, setNotifications] = useState<NotificationSummary[]>([]);

  const load = useCallback(async () => {
    try {
      setNotifications((await getNotifications()).notifications);
    } catch {
      // Offline, most likely. The next round tries again.
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(load, REFRESH_INTERVAL_MS);
    window.addEventListener('focus', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [load, refreshKey]);

  const markAllRead = useCallback(() => {
    const ids = notifications.filter((item) => !item.read).map((item) => item.id);
    if (ids.length > 0) {
      setNotifications((items) => items.map((item) => ({ ...item, read: true })));
      markNotificationsRead(ids).catch(load);
    }
    return ids;
  }, [notifications, load]);

  return { notifications, markAllRead };
}
