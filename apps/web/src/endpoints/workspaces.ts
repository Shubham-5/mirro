import type { WorkspaceSummary } from '@mirro/contracts';
import { apiCall } from '@/utils/apiCall';

export const getWorkspaces = () =>
  apiCall<{ workspaces: WorkspaceSummary[] }>('GET', '/workspaces');

export const createWorkspace = (name: string) =>
  apiCall<WorkspaceSummary>('POST', '/workspaces', { name });
