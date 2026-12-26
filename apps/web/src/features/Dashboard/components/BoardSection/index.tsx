import { can } from '@mirro/contracts';
import { Plus, Trash2, Users } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/Button';
import type { BoardSectionProps } from './types';

export function BoardSection({ title, boards, onCreate, onManage, onDelete }: BoardSectionProps) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="flex gap-2">
          {onManage && (
            <Button variant="plain" onClick={onManage}>
              <Users size={16} aria-hidden /> Members
            </Button>
          )}
          {onCreate && (
            <Button onClick={onCreate}>
              <Plus size={16} aria-hidden /> New board
            </Button>
          )}
        </div>
      </div>
      {boards.length === 0 ? (
        <p className="rounded-md border border-dashed border-line px-4 py-8 text-center text-muted">
          No boards here yet.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line bg-white">
          {boards.map((board) => (
            <li key={board.id} className="flex items-center gap-3 pr-3 hover:bg-paper">
              <Link to={`/board/${board.id}`} className="flex-1 px-4 py-3 font-medium">
                {board.title}
                <span className="ml-3 text-sm font-normal text-muted">{board.role}</span>
              </Link>
              <time className="text-sm text-muted">
                {new Date(board.updatedAt).toLocaleDateString()}
              </time>
              {can(board.role, 'board:manage') && (
                <button
                  type="button"
                  aria-label={`Delete ${board.title}`}
                  onClick={() => onDelete(board)}
                  className="rounded p-1.5 text-muted hover:text-red-700"
                >
                  <Trash2 size={16} aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
