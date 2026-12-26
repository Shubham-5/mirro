import type { BoardObject } from '@mirro/contracts';
import type { Point, Rect, Segment } from '../../types';
import { INK, LINE_HEIGHT, TEXT_PADDING } from './constants';
import { layoutText } from './textLayout';

const HEAD_LENGTH = 11;
const HEAD_ANGLE = 0.45;

/** Where the line ends and the two back corners of the arrowhead. Its tip is the segment's end. */
export function arrowShape({ start, end }: Segment): { neck: Point; head: Point[] } {
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const behindTip = (side: number) => ({
    x: end.x - Math.cos(angle + side) * HEAD_LENGTH,
    y: end.y - Math.sin(angle + side) * HEAD_LENGTH,
  });
  return { neck: behindTip(0), head: [behindTip(-HEAD_ANGLE), behindTip(HEAD_ANGLE)] };
}

export type PlacedText = {
  fontSize: number;
  color: string;
  align: 'left' | 'center';
  /** `y` is the middle of the line. */
  lines: Array<{ text: string } & Point>;
};

export function placeText(object: BoardObject, bounds: Rect): PlacedText {
  const { fontSize, lines } = layoutText(object);
  const isPlainText = object.type === 'text';
  const lineHeight = fontSize * LINE_HEIGHT;
  const x = isPlainText ? bounds.x + TEXT_PADDING : bounds.x + bounds.w / 2;
  const top = isPlainText
    ? bounds.y + TEXT_PADDING
    : bounds.y + (bounds.h - lines.length * lineHeight) / 2;
  return {
    fontSize,
    color: isPlainText ? object.color : INK,
    align: isPlainText ? 'left' : 'center',
    lines: lines.map((text, i) => ({ text, x, y: top + (i + 0.5) * lineHeight })),
  };
}
