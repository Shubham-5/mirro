import type { BoardPerson, CommentSummary, CreateCommentInput } from '@mirro/contracts';
import { apiCall } from '@/utils/apiCall';

export const getPeople = (boardId: string) =>
  apiCall<{ people: BoardPerson[] }>('GET', `/boards/${boardId}/people`);

export const getComments = (boardId: string) =>
  apiCall<{ comments: CommentSummary[] }>('GET', `/boards/${boardId}/comments`);

export const createComment = (boardId: string, comment: CreateCommentInput) =>
  apiCall<{ id: string }>('POST', `/boards/${boardId}/comments`, comment);

export const resolveComments = (boardId: string, objectId: string) =>
  apiCall<void>('POST', `/boards/${boardId}/comments/resolve`, { objectId });

export const deleteComment = (boardId: string, commentId: string) =>
  apiCall<void>('DELETE', `/boards/${boardId}/comments/${commentId}`);
