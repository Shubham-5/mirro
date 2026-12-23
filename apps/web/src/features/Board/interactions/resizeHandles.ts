import { HANDLE_SIZE } from '../constants';
import type { Point, Rect } from '../types';
import { SMALLEST_SIDE } from './constants';
import type { Handle } from './types';

const PULLS = [-1, 0, 1] as const;

export function handlePositions(rect: Rect): Handle[] {
  return PULLS.flatMap((pullX) =>
    PULLS.filter((pullY) => pullX !== 0 || pullY !== 0).map((pullY) => ({
      pullX,
      pullY,
      x: rect.x + (rect.w * (pullX + 1)) / 2,
      y: rect.y + (rect.h * (pullY + 1)) / 2,
    })),
  );
}

export function findHandle(rect: Rect, point: Point, zoom: number): Handle | null {
  const reach = HANDLE_SIZE / zoom;
  return (
    handlePositions(rect).find(
      (handle) => Math.abs(handle.x - point.x) <= reach && Math.abs(handle.y - point.y) <= reach,
    ) ?? null
  );
}

/** The opposite side stays where it is, also when the smallest size is reached. */
export function resizeRect(rect: Rect, handle: Handle, dx: number, dy: number): Rect {
  const w = Math.max(SMALLEST_SIDE, rect.w + dx * handle.pullX);
  const h = Math.max(SMALLEST_SIDE, rect.h + dy * handle.pullY);
  return {
    x: handle.pullX === -1 ? rect.x + rect.w - w : rect.x,
    y: handle.pullY === -1 ? rect.y + rect.h - h : rect.y,
    w,
    h,
  };
}

export function cursorFor({ pullX, pullY }: Handle): string {
  if (pullX === 0) return 'ns-resize';
  if (pullY === 0) return 'ew-resize';
  return pullX === pullY ? 'nwse-resize' : 'nesw-resize';
}
