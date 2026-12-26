import { FRAME_TITLE_HEIGHT } from '../../../constants';
import type { Scene } from '../../../session/scene';
import type { Rect } from '../../../types';
import { unionOf } from '../../../utils/geometry';
import { MARGIN } from '../constants';

/** Everything on the board plus a margin, or null when it is empty. */
export function exportArea(scene: Scene): Rect | null {
  const area = unionOf(scene.all().map((object) => scene.boundsFor(object)));
  if (!area) return null;
  return {
    x: area.x - MARGIN,
    y: area.y - MARGIN - FRAME_TITLE_HEIGHT,
    w: area.w + 2 * MARGIN,
    h: area.h + 2 * MARGIN + FRAME_TITLE_HEIGHT,
  };
}
