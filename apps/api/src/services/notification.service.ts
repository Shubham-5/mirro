import type { AppDependencies } from '../app';
import {
  markNotificationsRead,
  selectNotifications,
} from '../repositories/notification.repository';

type Dependencies = Pick<AppDependencies, 'db'>;

export const listNotifications = ({ db }: Dependencies, userId: string) =>
  selectNotifications(db, userId);

export const readNotifications = ({ db }: Dependencies, userId: string, ids: string[]) =>
  markNotificationsRead(db, userId, ids);
