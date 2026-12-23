import { FIT_MARGIN, MAX_ZOOM, MIN_ZOOM } from '../constants';
import type { Camera, Point, Rect } from '../types';

export const toBoard = (camera: Camera, screen: Point): Point => ({
  x: screen.x / camera.zoom + camera.x,
  y: screen.y / camera.zoom + camera.y,
});

export const toScreen = (camera: Camera, board: Point): Point => ({
  x: (board.x - camera.x) * camera.zoom,
  y: (board.y - camera.y) * camera.zoom,
});

export const panBy = (camera: Camera, dx: number, dy: number): Camera => ({
  ...camera,
  x: camera.x - dx / camera.zoom,
  y: camera.y - dy / camera.zoom,
});

/** Zooms while keeping the board position under `screen` where it is. */
export function zoomAt(camera: Camera, screen: Point, factor: number): Camera {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom * factor));
  const anchor = toBoard(camera, screen);
  return { zoom, x: anchor.x - screen.x / zoom, y: anchor.y - screen.y / zoom };
}

export function fitTo(content: Rect, width: number, height: number, margin = FIT_MARGIN): Camera {
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(
      1,
      (width - 2 * margin) / Math.max(content.w, 1),
      (height - 2 * margin) / Math.max(content.h, 1),
    ),
  );
  return {
    zoom,
    x: content.x + content.w / 2 - width / 2 / zoom,
    y: content.y + content.h / 2 - height / 2 / zoom,
  };
}
