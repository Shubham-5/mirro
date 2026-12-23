import { boundsOf, unionOf, type Point, type Rect } from '@mirro/board-model';
import type { BoardObject } from '@mirro/contracts';
import { CLEARANCE, FRAME_GAP } from './constants';

/**
 * The top-left corner for something new of this size: centred on `near` when nothing is there,
 * otherwise to the right of everything on the board.
 */
export function findFreeSpot(
  { w, h }: { w: number; h: number },
  near: Point,
  objects: BoardObject[],
): Point {
  // Connectors have no area of their own; they run between other objects.
  const taken = objects.filter((object) => object.type !== 'connector').map(boundsOf);
  const wanted = { x: near.x - w / 2, y: near.y - h / 2, w, h };
  const content = unionOf(taken);
  if (!content || !taken.some((rect) => overlaps(rect, wanted, CLEARANCE))) {
    return { x: wanted.x, y: wanted.y };
  }
  return { x: content.x + content.w + FRAME_GAP, y: content.y };
}

const overlaps = (a: Rect, b: Rect, margin: number) =>
  a.x < b.x + b.w + margin &&
  b.x < a.x + a.w + margin &&
  a.y < b.y + b.h + margin &&
  b.y < a.y + a.h + margin;
