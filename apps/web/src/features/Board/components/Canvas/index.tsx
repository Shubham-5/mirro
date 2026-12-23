import { useEffect, useRef } from 'react';
import { useBoard } from '../../hooks/useBoard';
import { attachKeyboard } from '../../interactions/keyboard';
import { PointerController } from '../../interactions/pointerController';
import { CanvasRenderer } from './canvasRenderer';

/** React only places the canvas. Drawing and input run outside React to stay fast. */
export function Canvas() {
  const session = useBoard();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const renderer = new CanvasRenderer(ref.current!, session);
    const pointer = new PointerController(ref.current!, session);
    const detachKeyboard = attachKeyboard(session, pointer);
    return () => {
      detachKeyboard();
      pointer.destroy();
      renderer.destroy();
    };
  }, [session]);

  return (
    <canvas ref={ref} aria-label="Whiteboard" className="absolute inset-0 size-full touch-none" />
  );
}
