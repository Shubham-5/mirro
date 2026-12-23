import { useEffect, useState } from 'react';
import { getBoard, renameBoard } from '@/endpoints/boards';
import type { BoardTitleProps } from './types';

export function BoardTitle({ boardId, editable }: BoardTitleProps) {
  const [title, setTitle] = useState('');

  useEffect(() => {
    // Offline the title is simply missing; the board itself still works.
    getBoard(boardId).then(
      (board) => setTitle(board.title),
      () => {},
    );
  }, [boardId]);

  if (!editable) return <h1 className="max-w-60 truncate font-medium">{title}</h1>;
  return (
    <input
      aria-label="Board title"
      value={title}
      maxLength={120}
      onChange={(event) => setTitle(event.target.value)}
      onBlur={() => {
        if (title.trim()) renameBoard(boardId, title.trim()).catch(() => {});
      }}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      className="w-44 min-w-0 truncate rounded px-1.5 py-0.5 font-medium hover:bg-paper"
    />
  );
}
