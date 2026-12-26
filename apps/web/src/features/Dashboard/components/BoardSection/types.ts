import type { BoardSummary } from '@mirro/contracts';

export type BoardSectionProps = {
  title: string;
  boards: BoardSummary[];
  /** Null when the user may not create boards here. */
  onCreate: (() => void) | null;
  /** Null when the user may not manage the members here. */
  onManage: (() => void) | null;
  onDelete: (board: BoardSummary) => void;
};
