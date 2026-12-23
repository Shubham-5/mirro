import { can } from '@mirro/contracts';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { ShareBoard } from '@/features/ShareBoard';
import { useBoardUi } from '../../hooks/useBoard';
import { BoardTitle } from './components/BoardTitle';
import { People } from './components/People';
import { STATUS_TEXT } from './constants';

export function TopBar({ boardId }: { boardId: string }) {
  const status = useBoardUi((ui) => ui.status);
  const role = useBoardUi((ui) => ui.role);
  const [sharing, setSharing] = useState(false);

  return (
    <header className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3 *:pointer-events-auto">
      <div className="flex min-w-0 items-center gap-3 rounded-lg border border-line bg-white px-3 py-2 shadow-sm">
        <Link to="/" aria-label="Back to your boards" className="max-sm:hidden">
          <Logo />
        </Link>
        <BoardTitle boardId={boardId} editable={can(role, 'board:edit')} />
        <span role="status" className="flex items-center gap-1.5 text-sm text-muted">
          <span
            className={`size-2 rounded-full ${status === 'online' ? 'bg-green-600' : 'bg-amber-500'}`}
            aria-hidden
          />
          {STATUS_TEXT[status]}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2 rounded-lg border border-line bg-white px-3 py-1.5 shadow-sm">
        <People />
        {role && !can(role, 'board:edit') && <span className="text-sm text-muted">{role}</span>}
        {can(role, 'board:manage') && <Button onClick={() => setSharing(true)}>Share</Button>}
      </div>
      {sharing && <ShareBoard boardId={boardId} onClose={() => setSharing(false)} />}
    </header>
  );
}
