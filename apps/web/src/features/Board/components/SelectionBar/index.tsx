import { can } from '@mirro/contracts';
import { Copy, Trash2 } from 'lucide-react';
import { useBoard, useBoardUi } from '../../hooks/useBoard';
import { duplicateSelection } from '../../interactions/keyboard';
import { SWATCHES } from './constants';

export function SelectionBar() {
  const session = useBoard();
  const selection = useBoardUi((ui) => ui.selection);
  const editable = useBoardUi((ui) => can(ui.role, 'board:edit'));
  if (!editable || selection.size === 0) return null;

  const paint = (color: string) =>
    session.batch(() => selection.forEach((id) => session.update(id, { color })));

  return (
    <div
      role="toolbar"
      aria-label="Selection"
      className="absolute bottom-20 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-lg border border-line bg-white p-2 shadow-md"
    >
      {SWATCHES.map(({ name, color }) => (
        <button
          key={color}
          type="button"
          aria-label={`${name} colour`}
          title={name}
          onClick={() => paint(color)}
          className="size-6 rounded-full border border-ink/20"
          style={{ backgroundColor: color }}
        />
      ))}
      <button
        type="button"
        aria-label="Duplicate"
        title="Duplicate (Ctrl+D)"
        onClick={() => duplicateSelection(session)}
        className="ml-1 rounded p-1.5 hover:bg-paper"
      >
        <Copy size={17} aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Delete"
        title="Delete (Del)"
        onClick={() => session.delete(selection)}
        className="rounded p-1.5 hover:bg-paper hover:text-red-700"
      >
        <Trash2 size={17} aria-hidden />
      </button>
    </div>
  );
}
