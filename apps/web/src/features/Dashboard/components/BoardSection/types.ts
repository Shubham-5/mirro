import type { BoardSummary } from '@mirro/contracts';

export type BoardSectionProps = {
  title: string;
  boards: BoardSummary[];
  /** Null when the user may not create boards here. */
  onCreate: (() => void) | null;
  onDelete: (board: BoardSummary) => void;
};
