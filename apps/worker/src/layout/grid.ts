import type { Point } from '@mirro/board-model';

type Size = { w: number; h: number };

export type Grid = Size & { positions: Point[] };

/** Places equal cells in rows, in order. Without `columns` the result is about square. */
export function layoutGrid(
  count: number,
  cell: Size,
  gap: number,
  columns = Math.ceil(Math.sqrt(count)),
): Grid {
  const rows = Math.ceil(count / columns);
  const usedColumns = Math.min(count, columns);
  return {
    positions: Array.from({ length: count }, (_, i) => ({
      x: (i % columns) * (cell.w + gap),
      y: Math.floor(i / columns) * (cell.h + gap),
    })),
    w: Math.max(0, usedColumns * (cell.w + gap) - gap),
    h: Math.max(0, rows * (cell.h + gap) - gap),
  };
}

/** Places boxes of different sizes in rows, starting a new row when one gets too wide. */
export function layoutRows(sizes: Size[], gap: number): Grid {
  const area = sizes.reduce((sum, { w, h }) => sum + (w + gap) * (h + gap), 0);
  // Somewhat wider than high, like a screen.
  const maxWidth = Math.max(Math.sqrt(area) * 1.4, ...sizes.map(({ w }) => w));
  const positions: Point[] = [];
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  let width = 0;
  for (const { w, h } of sizes) {
    if (x > 0 && x + w > maxWidth) {
      x = 0;
      y += rowHeight + gap;
      rowHeight = 0;
    }
    positions.push({ x, y });
    x += w + gap;
    width = Math.max(width, x - gap);
    rowHeight = Math.max(rowHeight, h);
  }
  return { positions, w: width, h: y + rowHeight };
}
