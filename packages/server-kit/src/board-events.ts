import type { Redis } from 'ioredis';

/** News from the API to every sync server. The message is the board id. */
export const BoardEvent = {
  /** Roles changed, so open connections must be checked again. */
  AccessChanged: 'mirro:access-changed',
  /** Comments were added, resolved or deleted, so open browsers should load them again. */
  CommentsChanged: 'mirro:comments-changed',
  /** An AI job was started, made progress or was undone. */
  AiJobsChanged: 'mirro:ai-jobs-changed',
} as const;
export type BoardEvent = (typeof BoardEvent)[keyof typeof BoardEvent];

export async function publishBoardEvent(
  redis: Redis,
  event: BoardEvent,
  boardId: string,
): Promise<void> {
  await redis.publish(event, boardId);
}
