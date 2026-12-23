import { can, type Role } from '@mirro/contracts';
import { BoardEvent, publishBoardEvent } from '@mirro/server-kit';
import type { AppDependencies } from '../app';
import { forbidden, notFound } from '../errors/http-error';
import {
  findComment,
  insertComment,
  markCommentsResolved,
  removeComment,
  selectOpenComments,
  selectParticipantIds,
  type NewComment,
} from '../repositories/comment.repository';
import { insertNotifications } from '../repositories/notification.repository';
import { selectBoardPeople } from '../repositories/sharing.repository';

type Dependencies = Pick<AppDependencies, 'db' | 'redis'>;

export const listComments = ({ db }: Dependencies, boardId: string) =>
  selectOpenComments(db, boardId);

export const listPeople = ({ db }: Dependencies, boardId: string) => selectBoardPeople(db, boardId);

/** Saves the comment and tells the people it concerns, or does neither. */
export async function createComment(
  { db, redis }: Dependencies,
  comment: NewComment,
  mentions: string[],
) {
  const { boardId, objectId, authorId } = comment;
  const people = await selectBoardPeople(db, boardId);
  // Never notify the author, or anyone who cannot open the board.
  const reachable = new Set(people.map((person) => person.id).filter((id) => id !== authorId));

  const id = await db.transaction(async (tx) => {
    const participants = await selectParticipantIds(tx, boardId, objectId);
    const commentId = await insertComment(tx, comment);
    const mentioned = new Set(mentions.filter((userId) => reachable.has(userId)));
    const replied = participants.filter(
      (userId) => reachable.has(userId) && !mentioned.has(userId),
    );
    await insertNotifications(tx, [
      ...[...mentioned].map((userId) => ({ userId, commentId, kind: 'mention' as const })),
      ...replied.map((userId) => ({ userId, commentId, kind: 'reply' as const })),
    ]);
    return commentId;
  });
  await publishBoardEvent(redis, BoardEvent.CommentsChanged, boardId);
  return { id };
}

/** Finishes the conversation on one object. */
export async function resolveComments(
  { db, redis }: Dependencies,
  boardId: string,
  objectId: string,
) {
  await markCommentsResolved(db, boardId, objectId);
  await publishBoardEvent(redis, BoardEvent.CommentsChanged, boardId);
}

export async function deleteComment(
  { db, redis }: Dependencies,
  boardId: string,
  commentId: string,
  user: { id: string; role: Role },
) {
  const comment = await findComment(db, boardId, commentId);
  if (!comment) throw notFound('Comment');
  if (comment.authorId !== user.id && !can(user.role, 'board:manage')) {
    throw forbidden('Only the author or a board owner can delete a comment');
  }
  await removeComment(db, commentId);
  await publishBoardEvent(redis, BoardEvent.CommentsChanged, boardId);
}
