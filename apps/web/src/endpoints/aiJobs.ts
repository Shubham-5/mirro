import type { AiJobSummary, CreateAiJobInput } from '@mirro/contracts';
import { apiCall } from '@/utils/apiCall';

export const getAiJobs = (boardId: string) =>
  apiCall<{ jobs: AiJobSummary[] }>('GET', `/boards/${boardId}/ai-jobs`);

export const createAiJob = (boardId: string, input: CreateAiJobInput) =>
  apiCall<{ id: string }>('POST', `/boards/${boardId}/ai-jobs`, input);

export const undoAiJob = (boardId: string, jobId: string) =>
  apiCall<void>('POST', `/boards/${boardId}/ai-jobs/${jobId}/undo`);
