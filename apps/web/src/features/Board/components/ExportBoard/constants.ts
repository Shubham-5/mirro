import type { ExportFormat } from './types';

export const FORMATS: Array<{ format: ExportFormat; label: string; hint: string }> = [
  { format: 'png', label: 'PNG', hint: 'A picture, for chats and slides' },
  { format: 'svg', label: 'SVG', hint: 'Shapes and text that other drawing apps can edit' },
  { format: 'pdf', label: 'PDF', hint: 'One page, for printing and sending' },
];

/** Empty space around the content. */
export const MARGIN = 40;
/** Twice the board's size keeps text sharp on good screens. */
export const PICTURE_SCALE = 2;
/** Browsers refuse larger canvases, so a huge board gets a smaller scale. */
export const LONGEST_SIDE_PX = 8192;
export const MOST_PIXELS = 40_000_000;
