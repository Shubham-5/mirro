import type { BoardObject } from '@mirro/contracts';
import { describe, expect, it } from 'vitest';
import { toBoard, toScreen, zoomAt } from '../src/features/Board/utils/camera';
import { edgeTowards } from '../src/features/Board/utils/geometry';
import { handlePositions, resizeRect } from '../src/features/Board/interactions/resizeHandles';

const object = (type: BoardObject['type']): BoardObject => ({
  id: 'a',
  type,
  x: 0,
  y: 0,
  w: 100,
  h: 100,
  text: '',
  color: '#ffffff',
  z: 0,
  from: null,
  to: null,
});

describe('edgeTowards', () => {
  it('ends on the corner of a rectangle and on the curve of an ellipse', () => {
    const target = { x: 500, y: 500 };
    expect(edgeTowards(object('rect'), target)).toEqual({ x: 100, y: 100 });
    expect(edgeTowards(object('ellipse'), target).x).toBeCloseTo(50 + 50 * Math.SQRT1_2);
  });
});

describe('camera', () => {
  it('keeps the point under the pointer still while zooming', () => {
    const camera = { x: 40, y: -10, zoom: 1 };
    const pointer = { x: 300, y: 200 };
    const zoomed = zoomAt(camera, pointer, 1.7);
    const after = toScreen(zoomed, toBoard(camera, pointer));
    expect(after.x).toBeCloseTo(pointer.x);
    expect(after.y).toBeCloseTo(pointer.y);
  });
});

describe('resizeRect', () => {
  it('keeps the opposite corner in place, even at the smallest size', () => {
    const rect = { x: 0, y: 0, w: 100, h: 100 };
    const topLeft = handlePositions(rect).find((h) => h.pullX === -1 && h.pullY === -1)!;
    expect(resizeRect(rect, topLeft, 500, 500)).toEqual({ x: 80, y: 80, w: 20, h: 20 });
  });
});
