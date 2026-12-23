import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useBoard, useBoardUi } from '../../hooks/useBoard';
import { toScreen } from '../../utils/camera';
import { LINE_HEIGHT } from '../Canvas/constants';
import type { ObjectTextBoxProps } from './types';
import { editorBox, shiftCaret } from './utils';

export function TextEditor() {
  const session = useBoard();
  const editingId = useBoardUi((ui) => ui.editingId);
  return editingId ? <ObjectTextBox key={editingId} session={session} id={editingId} /> : null;
}

/** A text box laid over the object. Every keystroke is saved, so others see the typing live. */
function ObjectTextBox({ session, id }: ObjectTextBoxProps) {
  const camera = useBoardUi((ui) => ui.camera);
  const [object, setObject] = useState(() => session.scene.get(id));
  const ref = useRef<HTMLTextAreaElement>(null);
  const caret = useRef<{ start: number; end: number } | null>(null);

  useEffect(
    () =>
      session.scene.subscribe(() => {
        const next = session.scene.get(id);
        const box = ref.current;
        if (box && next && next.text !== box.value) {
          caret.current = {
            start: shiftCaret(box.value, next.text, box.selectionStart),
            end: shiftCaret(box.value, next.text, box.selectionEnd),
          };
        }
        setObject(next);
      }),
    [session, id],
  );

  // Changing the value moves the caret to the end, so put it back after someone else's edit.
  useLayoutEffect(() => {
    if (!caret.current) return;
    ref.current?.setSelectionRange(caret.current.start, caret.current.end);
    caret.current = null;
  }, [object]);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  if (!object) return null;
  const box = editorBox(session, object);
  const position = toScreen(camera, box);

  return (
    <textarea
      ref={ref}
      aria-label="Edit text"
      value={object.text}
      maxLength={10_000}
      onChange={(event) => session.update(id, { text: event.target.value })}
      onBlur={() => session.ui.setState({ editingId: null })}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.currentTarget.blur();
      }}
      className="absolute top-0 left-0 origin-top-left resize-none rounded-sm bg-white/60 outline-2 outline-accent"
      style={{
        width: box.w,
        height: box.h,
        padding: box.padding,
        fontSize: box.fontSize,
        lineHeight: LINE_HEIGHT,
        textAlign: object.type === 'text' || object.type === 'frame' ? 'left' : 'center',
        transform: `translate(${position.x}px, ${position.y}px) scale(${camera.zoom})`,
      }}
    />
  );
}
