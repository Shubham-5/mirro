import type { Point } from '../types';

/** What happens between pressing and releasing the pointer. Points are screen positions. */
export type Gesture = { move: (screen: Point) => void; end: (screen: Point) => void };

/** Which side each handle pulls: -1 is left or top, 1 is right or bottom, 0 is neither. */
export type Handle = Point & { pullX: -1 | 0 | 1; pullY: -1 | 0 | 1 };
