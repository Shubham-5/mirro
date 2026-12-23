import { randomUUID } from 'node:crypto';
import { boundsOf, centerOf, OBJECT_DEFAULTS, type Point } from '@mirro/board-model';
import type { BoardChanges, BoardObject } from '@mirro/contracts';
import { z } from 'zod';
import { JobError } from '../errors/job-error';
import { FRAME_PADDING, GAP } from '../layout/constants';
import { findFreeSpot } from '../layout/free-spot';
import { layoutGrid } from '../layout/grid';
import { clip, UNTRUSTED_DATA_NOTE } from './text';
import type { Job } from './types';

const LONGEST_BOARD = 400_000;
const TEXT_WIDTH = 588;
const HEADING_HEIGHT = 50;
/** Estimates for text at the board's normal size, on the safe side. */
const CHARACTERS_PER_LINE = 48;
const LINE_HEIGHT = 26;
const TEXT_PADDING = 24;
const ACTION_COLOR = '#d6f5dd';

const answerSchema = z.object({
  overview: z.string(),
  keyPoints: z.array(z.string()),
  actionItems: z.array(z.object({ task: z.string(), owner: z.string().nullable() })),
});
type Summary = z.infer<typeof answerSchema>;

const INSTRUCTIONS = `You summarise a whiteboard for people who were not in the session.
- overview: 1 to 3 sentences on what the board is about and where it ended up.
- keyPoints: 2 to 6 short sentences with the main findings or decisions.
- actionItems: at most 9 concrete next steps that follow from the board, each under 15 words.
  Set owner only when the board names a person for it, otherwise null.
- Use only what is on the board. When it holds no next steps, return no action items.
"group" is the title of the frame an item is in. "arrows" connect items by their text.
${UNTRUSTED_DATA_NOTE}`;

export const summaryJob: Job<'summary'> = async (ai, objects, { near }) => {
  const data = describeBoard(objects);
  if (data.items.length === 0) throw new JobError('There is no text on this board to summarise');
  if (JSON.stringify(data).length > LONGEST_BOARD) {
    throw new JobError('This board has too much text to summarise');
  }
  const summary = await ai.ask({
    kind: 'summary',
    instructions: INSTRUCTIONS,
    data,
    schema: answerSchema,
  });
  return (latest) => drawSummary(summary, near, latest);
};

function describeBoard(objects: BoardObject[]) {
  const byId = new Map(objects.map((object) => [object.id, object]));
  const textOf = (id: string | null) => (id && byId.get(id)?.text) || null;
  const frames = objects.filter((object) => object.type === 'frame' && object.text);
  const groupOf = (object: BoardObject) => {
    const center = centerOf(boundsOf(object));
    return frames.find((frame) => isInside(center, frame))?.text ?? null;
  };
  const withText = objects.filter((object) => object.text.trim() !== '');
  return {
    items: withText
      .filter(({ type }) => type !== 'frame' && type !== 'connector')
      .map((object) => ({ type: object.type, text: object.text, group: groupOf(object) })),
    arrows: objects
      .filter(({ type }) => type === 'connector')
      .map(({ from, to, text }) => ({ from: textOf(from), to: textOf(to), label: text || null }))
      .filter(({ from, to }) => from && to),
  };
}

function isInside(point: Point, object: BoardObject): boolean {
  const { x, y, w, h } = boundsOf(object);
  return point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h;
}

export function drawSummary(summary: Summary, near: Point, latest: BoardObject[]): BoardChanges {
  const text = clip(
    [summary.overview, '', ...summary.keyPoints.map((point) => `• ${point}`)].join('\n'),
    3000,
  );
  const textHeight = heightOf(text);
  const actions = summary.actionItems.slice(0, 9);
  const grid = layoutGrid(actions.length, OBJECT_DEFAULTS.sticky, GAP, 3);
  const actionsHeight = actions.length > 0 ? GAP + HEADING_HEIGHT + grid.h : 0;
  const frame = {
    w: TEXT_WIDTH + 2 * FRAME_PADDING,
    h: textHeight + actionsHeight + 2 * FRAME_PADDING,
  };
  const origin = findFreeSpot(frame, near, latest);
  const left = origin.x + FRAME_PADDING;
  const top = origin.y + FRAME_PADDING;
  const headingTop = top + textHeight + GAP;

  const create: BoardChanges['create'] = [
    { id: randomUUID(), type: 'frame', text: 'Board summary', ...origin, ...frame },
    { id: randomUUID(), type: 'text', text, x: left, y: top, w: TEXT_WIDTH, h: textHeight },
  ];
  if (actions.length > 0) {
    const heading = { x: left, y: headingTop, w: TEXT_WIDTH, h: HEADING_HEIGHT };
    create.push({ id: randomUUID(), type: 'text', text: 'Action items', ...heading });
  }
  actions.forEach(({ task, owner }, i) => {
    const { x, y } = grid.positions[i]!;
    create.push({
      id: randomUUID(),
      type: 'sticky',
      text: clip(owner ? `${task}\n(${owner})` : task, 200),
      color: ACTION_COLOR,
      x: left + x,
      y: headingTop + HEADING_HEIGHT + y,
    });
  });
  return { create, update: [] };
}

function heightOf(text: string): number {
  const lines = text
    .split('\n')
    .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / CHARACTERS_PER_LINE)), 0);
  return lines * LINE_HEIGHT + TEXT_PADDING;
}
