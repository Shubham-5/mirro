import { OBJECT_DEFAULTS } from '@mirro/board-model';
import type { Template } from '../types';

const STAGES = ['Discover', 'Sign up', 'First use', 'Regular use', 'Recommend'];
const ROWS = [
  { title: 'What they do', color: '#ffe08a' },
  { title: 'What they think', color: '#cfe3ff' },
  { title: 'What is difficult', color: '#ffc9de' },
  { title: 'Our ideas', color: '#d6f5dd' },
];
const PADDING = 32;
const GAP = 24;
const LABEL_WIDTH = 190;
const STAGE_HEIGHT = 72;

const note = OBJECT_DEFAULTS.sticky;
const w = 2 * PADDING + LABEL_WIDTH + STAGES.length * (note.w + GAP);
const h = 2 * PADDING + STAGE_HEIGHT + ROWS.length * (note.h + GAP);
const columnAt = (index: number) => PADDING + LABEL_WIDTH + GAP + index * (note.w + GAP);
const rowAt = (index: number) => PADDING + STAGE_HEIGHT + GAP + index * (note.h + GAP);

export const userJourney: Template = {
  name: 'User journey',
  hint: 'Follow one person from first contact to loyal user',
  w,
  h,
  objects: [
    { type: 'frame', x: 0, y: 0, w, h, text: 'User journey' },
    ...STAGES.map((text, i) => ({
      type: 'rect' as const,
      x: columnAt(i),
      y: PADDING,
      w: note.w,
      h: STAGE_HEIGHT,
      color: '#e4e7eb',
      text,
    })),
    ...ROWS.flatMap(({ title, color }, row) => [
      {
        type: 'text' as const,
        x: PADDING,
        y: rowAt(row) + note.h / 2 - 25,
        w: LABEL_WIDTH,
        h: 50,
        text: title,
      },
      ...STAGES.map((_, i) => ({
        type: 'sticky' as const,
        x: columnAt(i),
        y: rowAt(row),
        w: note.w,
        h: note.h,
        color,
      })),
    ]),
  ],
};
