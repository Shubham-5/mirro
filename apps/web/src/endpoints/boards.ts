import type { BoardSummary } from '@mirro/contracts';
import { apiCall } from '@/utils/apiCall';

export const getBoards = () => apiCall<{ boards: BoardSummary[] }>('GET', '/boards');

export const getBoard = (boardId: string) => apiCall<BoardSummary>('GET', `/boards/${boardId}`);

export const createBoard = (workspaceId: string, title: string) =>
  apiCall<BoardSummary>('POST', `/workspaces/${workspaceId}/boards`, { title });

export const renameBoard = (boardId: string, title: string) =>
  apiCall<void>('PATCH', `/boards/${boardId}`, { title });

export const deleteBoard = (boardId: string) => apiCall<void>('DELETE', `/boards/${boardId}`);
