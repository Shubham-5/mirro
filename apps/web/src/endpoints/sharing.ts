import type { BoardMember, Role, ShareLink } from '@mirro/contracts';
import { apiCall } from '@/utils/apiCall';

export const getShareLinks = (boardId: string) =>
  apiCall<{ links: ShareLink[] }>('GET', `/boards/${boardId}/share-links`);

export const createShareLink = (boardId: string, role: Role) =>
  apiCall<ShareLink>('POST', `/boards/${boardId}/share-links`, { role });

export const deleteShareLink = (boardId: string, linkId: string) =>
  apiCall<void>('DELETE', `/boards/${boardId}/share-links/${linkId}`);

export const acceptShareLink = (token: string) =>
  apiCall<{ boardId: string; role: Role }>('POST', `/share/${encodeURIComponent(token)}/accept`);

export const getMembers = (boardId: string) =>
  apiCall<{ members: BoardMember[] }>('GET', `/boards/${boardId}/members`);

export const setMember = (boardId: string, email: string, role: Role) =>
  apiCall<void>('PUT', `/boards/${boardId}/members`, { email, role });

export const removeMember = (boardId: string, userId: string) =>
  apiCall<void>('DELETE', `/boards/${boardId}/members/${userId}`);
