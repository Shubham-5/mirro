import type { Tool } from '../types';

/** Shorter drags count as a click. */
export const CLICK_DISTANCE = 4;
export const SMALLEST_SIDE = 20;
export const DUPLICATE_OFFSET = 24;

export const TOOL_KEYS: Record<string, Tool> = {
  v: 'select',
  h: 'hand',
  n: 'sticky',
  r: 'rect',
  o: 'ellipse',
  t: 'text',
  c: 'connector',
  f: 'frame',
};

export const NUDGES: Record<string, [number, number]> = {
  arrowleft: [-1, 0],
  arrowright: [1, 0],
  arrowup: [0, -1],
  arrowdown: [0, 1],
};
