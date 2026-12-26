import { FRAME_GAP, OBJECT_DEFAULTS } from '@mirro/board-model';
import type { Template } from '../types';

const COLUMNS = [
  { title: 'What went well', color: '#d6f5dd' },
  { title: 'What could be better', color: '#ffc9de' },
  { title: 'What we will do next', color: '#cfe3ff' },
];
const ROWS = 3;
const PADDING = 32;
const GAP = 24;

const note = OBJECT_DEFAULTS.sticky;
const frame = {
  w: 2 * note.w + GAP + 2 * PADDING,
  h: ROWS * note.h + (ROWS - 1) * GAP + 2 * PADDING,
};

export const retrospective: Template = {
  name: 'Retrospective',
  hint: 'Look back on a project or sprint as a team',
  w: COLUMNS.length * (frame.w + FRAME_GAP) - FRAME_GAP,
  h: frame.h,
  objects: COLUMNS.flatMap(({ title, color }, column) => {
    const left = column * (frame.w + FRAME_GAP);
    return [
      { type: 'frame' as const, x: left, y: 0, ...frame, text: title },
      ...Array.from({ length: 2 * ROWS }, (_, i) => ({
        type: 'sticky' as const,
        x: left + PADDING + (i % 2) * (note.w + GAP),
        y: PADDING + Math.floor(i / 2) * (note.h + GAP),
        w: note.w,
        h: note.h,
        color,
      })),
    ];
  }),
};
