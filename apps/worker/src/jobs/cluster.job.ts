import { randomUUID } from 'node:crypto';
import { boundsOf, centerOf, unionOf } from '@mirro/board-model';
import type { BoardObject } from '@mirro/contracts';
import { z } from 'zod';
import { JobError } from '../errors/job-error';
import { FRAME_GAP, FRAME_PADDING, GAP } from '../layout/constants';
import { findFreeSpot } from '../layout/free-spot';
import { layoutGrid, layoutRows } from '../layout/grid';
import { clip, UNTRUSTED_DATA_NOTE } from './text';
import type { Job } from './types';

export type ClusterQuestion = { notes: Array<{ id: string; text: string }> };

const answerSchema = z.object({
  themes: z.array(z.object({ label: z.string(), noteIds: z.array(z.string()) })),
});
type Theme = { label: string; objectIds: string[] };

const INSTRUCTIONS = `You group sticky notes from a workshop into themes.
- Make 2 to 7 themes, fewer when there are few notes. Group by meaning, not by shared words.
- Label each theme in 2 to 5 words that say what its notes have in common.
- Put every note into exactly one theme, using its id.
${UNTRUSTED_DATA_NOTE}`;

export const clusterJob: Job<'cluster'> = async (ai, objects, { objectIds }) => {
  const selected = new Set(objectIds);
  const notes = objects.filter(
    ({ id, type, text }) => selected.has(id) && type === 'sticky' && text.trim() !== '',
  );
  if (notes.length < 2) throw new JobError('Select at least two sticky notes with text');

  // Short ids are cheaper than UUIDs and easier for the AI to repeat without mistakes.
  const idFor = new Map(notes.map((note, i) => [`n${i + 1}`, note.id]));
  const question: ClusterQuestion = {
    notes: notes.map((note, i) => ({ id: `n${i + 1}`, text: note.text })),
  };
  const answer = await ai.ask({
    kind: 'cluster',
    instructions: INSTRUCTIONS,
    data: question,
    schema: answerSchema,
  });
  const themes = assignNotes(answer.themes, idFor);
  return (latest) => drawThemes(themes, latest);
};

/** Makes sure that every note ends up in one theme, whatever the AI answered. */
function assignNotes(
  themes: z.infer<typeof answerSchema>['themes'],
  idFor: Map<string, string>,
): Theme[] {
  const remaining = new Map(idFor);
  const result = themes.map(({ label, noteIds }) => ({
    label: clip(label, 60),
    objectIds: noteIds.flatMap((noteId) => {
      const objectId = remaining.get(noteId);
      remaining.delete(noteId);
      return objectId ?? [];
    }),
  }));
  if (remaining.size > 0) result.push({ label: 'Other', objectIds: [...remaining.values()] });
  return result.filter((theme) => theme.objectIds.length > 0);
}

function drawThemes(themes: Theme[], latest: BoardObject[]) {
  const byId = new Map(latest.map((object) => [object.id, object]));
  const groups = themes
    .map(({ label, objectIds }) => ({
      label,
      notes: objectIds.flatMap((id) => byId.get(id) ?? []),
    }))
    .filter((group) => group.notes.length > 0);
  const notes = groups.flatMap((group) => group.notes);
  const area = unionOf(notes.map(boundsOf));
  if (!area) throw new JobError('The selected notes were deleted in the meantime');

  const cell = {
    w: Math.max(...notes.map((note) => Math.abs(note.w))),
    h: Math.max(...notes.map((note) => Math.abs(note.h))),
  };
  const grids = groups.map((group) => layoutGrid(group.notes.length, cell, GAP));
  const frames = grids.map(({ w, h }) => ({
    w: w + 2 * FRAME_PADDING,
    h: h + 2 * FRAME_PADDING,
  }));
  const rows = layoutRows(frames, FRAME_GAP);
  const moving = new Set(notes.map((note) => note.id));
  const others = latest.filter((object) => !moving.has(object.id));
  const origin = findFreeSpot(rows, centerOf(area), others);

  const frameAt = (i: number) => ({
    x: origin.x + rows.positions[i]!.x,
    y: origin.y + rows.positions[i]!.y,
  });
  return {
    create: groups.map(({ label }, i) => ({
      id: randomUUID(),
      type: 'frame' as const,
      text: label,
      ...frameAt(i),
      ...frames[i]!,
    })),
    update: groups.flatMap((group, i) =>
      group.notes.map((note, n) => {
        const position = grids[i]!.positions[n]!;
        return {
          id: note.id,
          patch: {
            x: frameAt(i).x + FRAME_PADDING + position.x,
            y: frameAt(i).y + FRAME_PADDING + position.y,
          },
        };
      }),
    ),
  };
}
