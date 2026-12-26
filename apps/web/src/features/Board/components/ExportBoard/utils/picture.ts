import type { Scene } from '../../../session/scene';
import type { Rect } from '../../../types';
import { PAPER } from '../../Canvas/constants';
import { drawObject } from '../../Canvas/drawObject';
import { LONGEST_SIDE_PX, MOST_PIXELS, PICTURE_SCALE } from '../constants';

/** Draws the area with the same code as the screen, so both look the same. */
export function drawPicture(scene: Scene, area: Rect): HTMLCanvasElement {
  const scale = Math.min(
    PICTURE_SCALE,
    LONGEST_SIDE_PX / Math.max(area.w, area.h),
    Math.sqrt(MOST_PIXELS / (area.w * area.h)),
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(area.w * scale);
  canvas.height = Math.ceil(area.h * scale);
  const context = canvas.getContext('2d')!;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.setTransform(scale, 0, 0, scale, -area.x * scale, -area.y * scale);
  for (const object of scene.all()) drawObject(context, object, scene.get, scale);
  return canvas;
}

export function toImage(canvas: HTMLCanvasElement, type: 'image/png' | 'image/jpeg') {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be created'))),
      type,
      0.92,
    );
  });
}
