import type { BoardObject } from '@mirro/contracts';
import { FRAME_TITLE_HEIGHT } from '../../constants';
import type { BoardSession } from '../../session/boardSession';
import { centerOf } from '../../utils/geometry';
import { TEXT_PADDING } from '../Canvas/constants';

/** Where the text box goes and how it looks, for each kind of object. */
export function editorBox(session: BoardSession, object: BoardObject) {
  const bounds = session.scene.boundsFor(object);
  if (object.type === 'frame') {
    const title = { ...bounds, y: bounds.y - FRAME_TITLE_HEIGHT - 4, h: FRAME_TITLE_HEIGHT };
    return { ...title, padding: 2, fontSize: 14 };
  }
  if (object.type === 'connector') {
    const { x, y } = centerOf(bounds);
    return { x: x - 80, y: y - 14, w: 160, h: 28, padding: 4, fontSize: 13 };
  }
  return { ...bounds, padding: TEXT_PADDING, fontSize: object.type === 'text' ? 20 : 16 };
}

/** Where the caret belongs after the text changed from `before` to `after` around it. */
export function shiftCaret(before: string, after: string, caret: number): number {
  let same = 0;
  while (same < caret && before[same] === after[same]) same++;
  // The change happened after the caret, so the caret does not move.
  if (same === caret) return caret;
  return Math.max(same, caret + after.length - before.length);
}
