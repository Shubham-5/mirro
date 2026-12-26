import type { BoardObject } from '@mirro/contracts';
import { z } from 'zod';
import { JobError } from '../errors/job-error';
import { checkLength, clip, UNTRUSTED_DATA_NOTE } from './text';
import type { Job } from './types';

const MOST_COMMENTS = 8;
const LONGEST_COMMENT = 1000;

/** AI providers limit how many allowed values an answer format may list. */
const MOST_TARGETS = 300;

/**
 * Lists the allowed ids in the format we send. Without it, the AI often answers with a name. An
 * unknown id still passes here, because one bad comment should not cost us the others.
 */
const answerSchema = (ids: string[]) =>
  z.object({
    comments: z.array(
      z.object({
        target: z.string().meta({ enum: ids }),
        problem: z.string(),
        suggestion: z.string(),
      }),
    ),
  });

const INSTRUCTIONS = `You are an experienced engineer who reviews a system design on a whiteboard.
"parts" are its components. "arrows" say which part uses or sends to which. Both have an id.
- Give 3 to ${MOST_COMMENTS} comments on what matters most, such as single points of failure, missing
  parts, security, data loss, load and unclear responsibilities. Fewer when the design is good.
- target: the id of the one part or arrow the comment is about. For something that is missing,
  choose the part it belongs next to.
- problem: what can go wrong here and when, in 1 or 2 sentences. Be specific to this design.
- suggestion: what to change, in 1 or 2 sentences.
- Never write ids in the texts. Call things by their names.
- Ignore what does not belong to a design. When there is no design, return no comments.
${UNTRUSTED_DATA_NOTE}`;

export const critiqueJob: Job<'critique'> = async (ai, objects) => {
  const { data, idFor } = describeDesign(objects);
  if (data.parts.length < 2) {
    throw new JobError('Draw a design with at least two named parts first');
  }
  if (idFor.size > MOST_TARGETS) throw new JobError('This board is too large for a critique');
  checkLength(data);
  const answer = await ai.ask({
    kind: 'critique',
    instructions: INSTRUCTIONS,
    data,
    schema: answerSchema([...idFor.keys()]),
  });
  const comments = answer.comments.slice(0, MOST_COMMENTS).flatMap((comment) => {
    const objectId = idFor.get(comment.target);
    // Postgres cannot store the zero character.
    const text = `${comment.problem}\n\n${comment.suggestion}`.replaceAll('\0', '').trim();
    return objectId && text ? [{ objectId, text: clip(text, LONGEST_COMMENT) }] : [];
  });
  if (comments.length === 0) throw new JobError('The AI found nothing to comment on');

  return (latest) => {
    const present = new Set(latest.map((object) => object.id));
    return {
      create: [],
      update: [],
      comments: comments.filter(({ objectId }) => present.has(objectId)),
    };
  };
};

export type DesignQuestion = {
  parts: Array<{ id: string; type: string; text: string }>;
  arrows: Array<{ id: string; from: string; to: string; label: string | null }>;
};

function describeDesign(objects: BoardObject[]) {
  const named = objects.filter(({ type, text }) => type !== 'connector' && text.trim() !== '');
  // Short ids are cheaper than UUIDs and easier for the AI to repeat without mistakes.
  const shortIds = new Map(named.map((object, i) => [object.id, `p${i + 1}`]));
  const arrows = objects.flatMap(({ id, type, text, from, to }) => {
    const start = from && shortIds.get(from);
    const end = to && shortIds.get(to);
    return type === 'connector' && start && end
      ? [{ objectId: id, from: start, to: end, label: text || null }]
      : [];
  });
  const data: DesignQuestion = {
    parts: named.map(({ id, type, text }) => ({ id: shortIds.get(id)!, type, text })),
    arrows: arrows.map(({ from, to, label }, i) => ({ id: `a${i + 1}`, from, to, label })),
  };
  const idFor = new Map<string, string>();
  named.forEach((object, i) => idFor.set(data.parts[i]!.id, object.id));
  arrows.forEach((arrow, i) => idFor.set(data.arrows[i]!.id, arrow.objectId));
  return { data, idFor };
}
