import { z } from 'zod';
import { plainText } from './text';

const objectId = z.string().min(1).max(64);

export const createCommentSchema = z.object({
  objectId,
  text: plainText(2000),
  /** Ids of the people mentioned. Ids, because two people can have the same name. */
  mentions: z.array(z.uuid()).max(50).default([]),
});
export type CreateCommentInput = z.input<typeof createCommentSchema>;

export const resolveCommentsSchema = z.object({ objectId });

/** Someone with access to a board. No email address: everyone on the board can see this. */
export type BoardPerson = { id: string; name: string };

export type CommentSummary = {
  id: string;
  objectId: string;
  text: string;
  /** For a comment by the AI, the person who asked for it. */
  author: BoardPerson;
  fromAi: boolean;
  createdAt: string;
};
