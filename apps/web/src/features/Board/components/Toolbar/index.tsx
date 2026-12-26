import { can } from '@mirro/contracts';
import { LayoutTemplate, Redo2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useBoard, useBoardUi } from '../../hooks/useBoard';
import { Templates } from '../Templates';
import { TOOLS, VIEW_TOOLS } from './constants';

export function Toolbar() {
  const session = useBoard();
  const current = useBoardUi((ui) => ui.tool);
  const canUndo = useBoardUi((ui) => ui.canUndo || ui.aiUndoId !== null);
  const canRedo = useBoardUi((ui) => ui.canRedo);
  const editable = useBoardUi((ui) => can(ui.role, 'board:edit'));
  const [choosing, setChoosing] = useState(false);
  const tools = editable ? TOOLS : VIEW_TOOLS;

  return (
    <div
      role="toolbar"
      aria-label="Tools"
      className="absolute bottom-4 left-1/2 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 gap-1 overflow-x-auto rounded-lg border border-line bg-white p-1.5 shadow-md"
    >
      {tools.map(({ tool, label, shortcut, icon: Icon }) => (
        <button
          key={tool}
          type="button"
          aria-label={label}
          aria-pressed={current === tool}
          title={`${label} (${shortcut})`}
          onClick={() => session.ui.setState({ tool })}
          className="rounded-md p-2.5 hover:bg-paper aria-pressed:bg-ink aria-pressed:text-white"
        >
          <Icon size={19} aria-hidden />
        </button>
      ))}
      {editable && (
        <>
          <button
            type="button"
            aria-label="Templates"
            title="Templates"
            onClick={() => setChoosing(true)}
            className="rounded-md p-2.5 hover:bg-paper"
          >
            <LayoutTemplate size={19} aria-hidden />
          </button>
          <span className="mx-1 w-px shrink-0 bg-line" aria-hidden />
          <button
            type="button"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={() => session.undo()}
            className="rounded-md p-2.5 hover:bg-paper disabled:opacity-30"
          >
            <Undo2 size={19} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            disabled={!canRedo}
            onClick={() => session.redo()}
            className="rounded-md p-2.5 hover:bg-paper disabled:opacity-30"
          >
            <Redo2 size={19} aria-hidden />
          </button>
        </>
      )}
      {choosing && <Templates onClose={() => setChoosing(false)} />}
    </div>
  );
}
