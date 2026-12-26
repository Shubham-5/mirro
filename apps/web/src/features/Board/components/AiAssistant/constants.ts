import type { AiJobKind, AiJobStatus } from '@mirro/contracts';

export const MAX_PROMPT_LENGTH = 4000;

export const KIND_TEXT: Record<AiJobKind, string> = {
  cluster: 'Group notes',
  diagram: 'Diagram',
  summary: 'Summary',
  critique: 'Design critique',
};

export const STATUS_TEXT: Record<AiJobStatus, string> = {
  waiting: 'Waiting to start',
  reading: 'Reading the board',
  thinking: 'Thinking',
  drawing: 'Adding the result',
  done: 'Done',
  failed: 'Failed',
  undone: 'Undone',
};

/** How full the progress bar is, for jobs that are still running. */
export const PROGRESS: Partial<Record<AiJobStatus, number>> = {
  waiting: 0.05,
  reading: 0.2,
  thinking: 0.5,
  drawing: 0.9,
};
