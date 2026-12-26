import type { BoardObject } from '@mirro/contracts';
import { FONT_FAMILY, FONT_SIZES, LINE_HEIGHT, TEXT_PADDING } from './constants';

export type TextLayout = { fontSize: number; lines: string[] };

const measure = document.createElement('canvas').getContext('2d')!;
const cache = new WeakMap<BoardObject, TextLayout>();

/** Measuring text is slow, so results are kept until the object changes. */
export function layoutText(object: BoardObject): TextLayout {
  const cached = cache.get(object);
  if (cached) return cached;
  const layout = computeLayout(object);
  cache.set(object, layout);
  return layout;
}

function computeLayout({ type, text, w, h }: BoardObject): TextLayout {
  const width = Math.max(Math.abs(w) - TEXT_PADDING * 2, 10);
  if (type === 'text')
    return { fontSize: FONT_SIZES[0]!, lines: wrap(text, width, FONT_SIZES[0]!) };

  const height = Math.max(Math.abs(h) - TEXT_PADDING * 2, 10);
  let layout: TextLayout = { fontSize: FONT_SIZES[0]!, lines: [] };
  for (const fontSize of FONT_SIZES) {
    layout = { fontSize, lines: wrap(text, width, fontSize) };
    if (layout.lines.length * fontSize * LINE_HEIGHT <= height) return layout;
  }
  const visible = Math.max(1, Math.floor(height / (layout.fontSize * LINE_HEIGHT)));
  return { ...layout, lines: layout.lines.slice(0, visible) };
}

export function textWidth(text: string, font: string): number {
  measure.font = font;
  return measure.measureText(text).width;
}

function wrap(text: string, width: number, fontSize: number): string[] {
  measure.font = `${fontSize}px ${FONT_FAMILY}`;
  const fits = (line: string) => measure.measureText(line).width <= width;
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const longer = line ? `${line} ${word}` : word;
      if (fits(longer)) {
        line = longer;
        continue;
      }
      if (line) lines.push(line);
      line = word;
      // A single word wider than the box, such as a long link, is cut where it no longer fits.
      while (line.length > 1 && !fits(line)) {
        let cut = line.length - 1;
        while (cut > 1 && !fits(line.slice(0, cut))) cut--;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    lines.push(line);
  }
  return lines;
}
