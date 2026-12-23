import type { ConnectionStatus } from '../../types';

export const STATUS_TEXT: Record<ConnectionStatus, string> = {
  connecting: 'Connecting…',
  online: 'Live',
  offline: 'Offline. Changes are kept and will sync.',
  denied: 'No access',
};
