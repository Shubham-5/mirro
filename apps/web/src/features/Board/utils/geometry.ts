import type { BoardObject } from '@mirro/contracts';
import type { Point, Rect, Segment } from '../types';

/** A rectangle between two corners, whichever way it was dragged. */
export const rectBetween = (a: Point, b: Point): Rect => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(a.x - b.x),
  h: Math.abs(a.y - b.y),
});

export const boundsOf = ({ x, y, w, h }: Rect): Rect =>
  rectBetween({ x, y }, { x: x + w, y: y + h });

export const centerOf = ({ x, y, w, h }: Rect): Point => ({ x: x + w / 2, y: y + h / 2 });

export const contains = (rect: Rect, point: Point, margin = 0) =>
  point.x >= rect.x - margin &&
  point.x <= rect.x + rect.w + margin &&
  point.y >= rect.y - margin &&
  point.y <= rect.y + rect.h + margin;

export function unionOf(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.w));
  const bottom = Math.max(...rects.map((r) => r.y + r.h));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const lengthSquared = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const along =
    lengthSquared === 0
      ? 0
      : ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / lengthSquared;
  const t = Math.max(0, Math.min(1, along));
  return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
}

/** Where a line from the middle of `object` towards `target` leaves its outline. */
export function edgeTowards(object: BoardObject, target: Point): Point {
  const bounds = boundsOf(object);
  const center = centerOf(bounds);
  const dx = target.x - center.x;
  const dy = target.y - center.y;
  if (dx === 0 && dy === 0) return center;
  // How far the target is, counted in half-widths and half-heights of the object.
  const across = Math.abs(dx) / (bounds.w / 2 || 1);
  const down = Math.abs(dy) / (bounds.h / 2 || 1);
  const distance = object.type === 'ellipse' ? Math.hypot(across, down) : Math.max(across, down);
  return { x: center.x + dx / distance, y: center.y + dy / distance };
}

/** Ends attached to an object follow it; loose ends use the connector's own position. */
export function connectorSegment(
  connector: BoardObject,
  find: (id: string) => BoardObject | undefined,
): Segment {
  const from = connector.from ? find(connector.from) : undefined;
  const to = connector.to ? find(connector.to) : undefined;
  const looseStart = { x: connector.x, y: connector.y };
  const looseEnd = { x: connector.x + connector.w, y: connector.y + connector.h };
  const startAim = from ? centerOf(boundsOf(from)) : looseStart;
  const endAim = to ? centerOf(boundsOf(to)) : looseEnd;
  return {
    start: from ? edgeTowards(from, endAim) : looseStart,
    end: to ? edgeTowards(to, startAim) : looseEnd,
  };
}
