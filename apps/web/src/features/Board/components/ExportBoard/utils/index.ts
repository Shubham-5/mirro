import type { Scene } from '../../../session/scene';
import type { ExportFormat } from '../types';
import { exportArea } from './area';
import { createPdf } from './pdf';
import { drawPicture, toImage } from './picture';
import { createSvg } from './svg';

/** The whole board as a file. */
export async function createFile(scene: Scene, format: ExportFormat): Promise<Blob> {
  const area = exportArea(scene);
  if (!area) throw new Error('There is nothing on this board to export yet');
  if (format === 'svg') return new Blob([createSvg(scene, area)], { type: 'image/svg+xml' });

  const canvas = drawPicture(scene, area);
  if (format === 'png') return toImage(canvas, 'image/png');
  const jpeg = await toImage(canvas, 'image/jpeg');
  return createPdf({
    jpeg,
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
    w: area.w,
    h: area.h,
  });
}
