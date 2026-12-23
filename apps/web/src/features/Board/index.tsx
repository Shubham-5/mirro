import { Link } from 'react-router';
import { AiAssistant } from './components/AiAssistant';
import { Canvas } from './components/Canvas';
import { Comments } from './components/Comments';
import { Cursors } from './components/Cursors';
import { ObjectList } from './components/ObjectList';
import { SelectionBar } from './components/SelectionBar';
import { TextEditor } from './components/TextEditor';
import { Toolbar } from './components/Toolbar';
import { TopBar } from './components/TopBar';
import { ZoomControls } from './components/ZoomControls';
import { BoardContext, useBoardUi } from './hooks/useBoard';
import { useBoardSession } from './hooks/useBoardSession';
import { useLinkedObject } from './hooks/useLinkedObject';
import type { BoardProps } from './types';

export function Board({ boardId, user }: BoardProps) {
  const session = useBoardSession(boardId, user);
  if (!session) return null;
  return (
    <BoardContext value={session}>
      <BoardLayout boardId={boardId} user={user} />
    </BoardContext>
  );
}

function BoardLayout({ boardId, user }: BoardProps) {
  const denied = useBoardUi((ui) => ui.status === 'denied');
  const loaded = useBoardUi((ui) => ui.loaded);
  useLinkedObject();

  if (denied) {
    return (
      <main className="grid min-h-dvh place-content-center gap-2 text-center">
        <h1 className="text-xl font-bold">You do not have access to this board</h1>
        <Link to="/" className="font-medium text-accent hover:underline">
          Go to your boards
        </Link>
      </main>
    );
  }
  return (
    <main className="fixed inset-0 overflow-hidden" data-loaded={loaded}>
      <Canvas />
      <Cursors />
      <Comments boardId={boardId} userId={user.id} />
      <AiAssistant boardId={boardId} userId={user.id} />
      <TextEditor />
      <ObjectList />
      <TopBar boardId={boardId} />
      <SelectionBar />
      <Toolbar />
      <ZoomControls />
    </main>
  );
}
