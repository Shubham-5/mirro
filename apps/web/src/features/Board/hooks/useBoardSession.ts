import type { UserProfile } from '@mirro/contracts';
import { useEffect, useState } from 'react';
import { getToken } from '@/utils/token';
import { BoardSession } from '../session/boardSession';

/** Opens the board while the component is on screen and closes it afterwards. */
export function useBoardSession(boardId: string, user: UserProfile): BoardSession | null {
  const [session, setSession] = useState<BoardSession | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const opened = new BoardSession({ boardId, user, token });
    setSession(opened);
    return () => {
      setSession(null);
      opened.destroy();
    };
  }, [boardId, user]);

  return session;
}
