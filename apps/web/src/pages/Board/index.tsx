import { useParams } from 'react-router';
import { useAuth } from '@/features/Auth/store';
import { Board } from '@/features/Board';

export function BoardPage() {
  const { boardId } = useParams();
  const user = useAuth((state) => state.user);
  return boardId && user ? <Board key={boardId} boardId={boardId} user={user} /> : null;
}
