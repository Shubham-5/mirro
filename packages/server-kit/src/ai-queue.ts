/** The API puts jobs on this queue and the worker takes them off. */
export const AI_QUEUE = 'ai-jobs';

/** Only the id: everything else is in the database, which stays the one source of truth. */
export type AiQueueMessage = { jobId: string };
