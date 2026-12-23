import { useEffect, useRef } from 'react';
import { fitTo } from '../../../../utils/camera';
import { boundsOf, connectorSegment, rectBetween, unionOf } from '../../../../utils/geometry';
import { drawObject } from '../../../Canvas/drawObject';
import type { VersionPreviewProps } from '../../types';
import { PREVIEW_HEIGHT, PREVIEW_MARGIN } from './constants';

/** Draws a whole version, scaled to fit, with the same code as the board itself. */
export function VersionPreview({ objects }: VersionPreviewProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext('2d')!;
    const ratio = window.devicePixelRatio;
    const width = canvas.clientWidth;
    // Setting the size also clears what was drawn before.
    canvas.width = width * ratio;
    canvas.height = PREVIEW_HEIGHT * ratio;

    const byId = new Map(objects.map((object) => [object.id, object]));
    const find = (id: string) => byId.get(id);
    const content = unionOf(
      objects.map((object) => {
        if (object.type !== 'connector') return boundsOf(object);
        const { start, end } = connectorSegment(object, find);
        return rectBetween(start, end);
      }),
    );
    if (!content) return;

    const camera = fitTo(content, width, PREVIEW_HEIGHT, PREVIEW_MARGIN);
    const scale = camera.zoom * ratio;
    context.setTransform(scale, 0, 0, scale, -camera.x * scale, -camera.y * scale);
    for (const object of objects) drawObject(context, object, find, camera.zoom);
  }, [objects]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`Preview with ${objects.length} objects`}
      style={{ height: PREVIEW_HEIGHT }}
      className="w-full rounded-md border border-line bg-paper object-contain"
    />
  );
}
