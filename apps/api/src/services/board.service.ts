import { BoardEvent, publishBoardEvent } from '@mirro/server-kit';
import type { AppDependencies } from '../app';
import { notFound } from '../errors/http-error';
import {
  findBoard,
  removeBoard,
  selectBoards,
  updateBoardTitle,
} from '../repositories/board.repository';

type Dependencies = Pick<AppDependencies, 'db' | 'redis'>;

export const listBoards = ({ db }: Dependencies, userId: string) => selectBoards(db, userId);

export async function getBoard({ db }: Dependencies, boardId: string) {
  const board = await findBoard(db, boardId);
  if (!board) throw notFound('Board');
  return board;
}

export const renameBoard = ({ db }: Dependencies, boardId: string, title: string) =>
  updateBoardTitle(db, boardId, title);

export async function deleteBoard({ db, redis }: Dependencies, boardId: string) {
  await removeBoard(db, boardId);
  // Nobody has a role on a deleted board, so this disconnects everyone still on it.
  await publishBoardEvent(redis, BoardEvent.AccessChanged, boardId);
}
