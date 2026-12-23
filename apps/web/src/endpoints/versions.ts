import type { VersionDetails, VersionSummary } from '@mirro/contracts';
import { apiCall } from '@/utils/apiCall';

export const getVersions = (boardId: string) =>
  apiCall<{ versions: VersionSummary[] }>('GET', `/boards/${boardId}/versions`);

export const getVersion = (boardId: string, versionId: string) =>
  apiCall<VersionDetails>('GET', `/boards/${boardId}/versions/${versionId}`);

export const createVersion = (boardId: string, name: string) =>
  apiCall<{ id: string }>('POST', `/boards/${boardId}/versions`, { name });

export const restoreVersion = (boardId: string, versionId: string) =>
  apiCall<{ restored: string }>('POST', `/boards/${boardId}/versions/${versionId}/restore`);
