import type { BoardPerson, CommentSummary } from '@mirro/contracts';

export type CommentsProps = { boardId: string; userId: string };

export type CommentBadgesProps = { comments: CommentSummary[] };

export type CommentPanelProps = {
  boardId: string;
  userId: string;
  objectId: string;
  /** Only the ones on this object. */
  comments: CommentSummary[];
};

export type CommentItemProps = {
  comment: CommentSummary;
  people: BoardPerson[];
  onDelete: (() => void) | null;
};

export type CommentFormProps = {
  /** Everyone who can be mentioned. */
  people: BoardPerson[];
  /** Resolves to false when saving failed. */
  onSend: (text: string, mentions: string[]) => Promise<boolean>;
};
