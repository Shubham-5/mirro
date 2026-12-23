import type { BoardSession } from '../session/boardSession';
import { DUPLICATE_OFFSET, NUDGES, TOOL_KEYS } from './constants';
import type { PointerController } from './pointerController';

const isTyping = (event: KeyboardEvent) =>
  event.target instanceof HTMLElement &&
  event.target.closest('input, textarea, select, dialog') !== null;

/** Returns a function that removes the shortcuts again. */
export function attachKeyboard(session: BoardSession, pointer: PointerController): () => void {
  const handleDown = (event: KeyboardEvent) => {
    if (isTyping(event)) return;
    const key = event.key.toLowerCase();
    if (key === ' ') {
      // Space also presses the focused button, which would be surprising while panning.
      event.preventDefault();
      pointer.spaceHeld = true;
    } else if (event.ctrlKey || event.metaKey) {
      if (handleCommand(session, key, event.shiftKey)) event.preventDefault();
    } else if (handleKey(session, key, event.shiftKey)) {
      event.preventDefault();
    }
  };
  const handleUp = (event: KeyboardEvent) => {
    if (event.key === ' ') pointer.spaceHeld = false;
  };
  window.addEventListener('keydown', handleDown);
  window.addEventListener('keyup', handleUp);
  return () => {
    window.removeEventListener('keydown', handleDown);
    window.removeEventListener('keyup', handleUp);
  };
}

function handleCommand(session: BoardSession, key: string, shift: boolean): boolean {
  if (key === 'a') {
    session.select(session.scene.all().map((object) => object.id));
    return true;
  }
  if (!session.canEdit) return false;
  if (key === 'z' && !shift) session.undo();
  else if (key === 'y' || (key === 'z' && shift)) session.redo();
  else if (key === 'd') duplicateSelection(session);
  else return false;
  return true;
}

function handleKey(session: BoardSession, key: string, shift: boolean): boolean {
  const { selection } = session.ui.getState();
  if (key === 'escape') {
    session.select([]);
    session.ui.setState({ tool: 'select' });
    return true;
  }
  const tool = TOOL_KEYS[key];
  if (tool && (session.canEdit || tool === 'select' || tool === 'hand')) {
    session.ui.setState({ tool });
    return true;
  }
  if (!session.canEdit || selection.size === 0) return false;
  if (key === 'delete' || key === 'backspace') {
    session.delete(selection);
    return true;
  }
  const nudge = NUDGES[key];
  if (nudge) {
    const step = shift ? 10 : 1;
    session.batch(() => {
      for (const id of selection) {
        const object = session.scene.get(id)!;
        session.update(id, { x: object.x + nudge[0] * step, y: object.y + nudge[1] * step });
      }
    });
    return true;
  }
  if (key === 'enter' && selection.size === 1) {
    session.ui.setState({ editingId: [...selection][0]! });
    return true;
  }
  return false;
}

export function duplicateSelection(session: BoardSession): void {
  const originals = [...session.ui.getState().selection].flatMap(
    (id) => session.scene.get(id) ?? [],
  );
  const newIds = new Map(originals.map(({ id }) => [id, crypto.randomUUID() as string]));
  session.batch(() => {
    for (const { id, ...copy } of originals) {
      session.create({
        ...copy,
        id: newIds.get(id)!,
        // Left out so that copies land on top.
        z: undefined,
        x: copy.x + DUPLICATE_OFFSET,
        y: copy.y + DUPLICATE_OFFSET,
        // Connect copies to copies. Ends attached to something not copied stay on the original.
        from: copy.from && (newIds.get(copy.from) ?? copy.from),
        to: copy.to && (newIds.get(copy.to) ?? copy.to),
      });
    }
  });
  session.select(newIds.values());
}
