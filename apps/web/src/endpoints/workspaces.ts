import type { Member, Role, WorkspaceSummary } from '@mirro/contracts';
import { apiCall } from '@/utils/apiCall';

export const getWorkspaces = () =>
  apiCall<{ workspaces: WorkspaceSummary[] }>('GET', '/workspaces');

export const createWorkspace = (name: string) =>
  apiCall<WorkspaceSummary>('POST', '/workspaces', { name });

export const getWorkspaceMembers = (workspaceId: string) =>
  apiCall<{ members: Member[] }>('GET', `/workspaces/${workspaceId}/members`);

export const setWorkspaceMember = (workspaceId: string, email: string, role: Role) =>
  apiCall<void>('PUT', `/workspaces/${workspaceId}/members`, { email, role });

export const removeWorkspaceMember = (workspaceId: string, userId: string) =>
  apiCall<void>('DELETE', `/workspaces/${workspaceId}/members/${userId}`);
