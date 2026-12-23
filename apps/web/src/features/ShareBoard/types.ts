import type { BoardMember, ShareLink } from '@mirro/contracts';

export type ShareBoardProps = { boardId: string; onClose: () => void };

/** Runs a change, then reloads the dialog or shows what went wrong. */
export type Attempt = (action: () => Promise<unknown>) => Promise<void>;

export type InviteFormProps = { boardId: string; attempt: Attempt };
export type MemberListProps = { boardId: string; members: BoardMember[]; attempt: Attempt };
export type ShareLinksProps = { boardId: string; links: ShareLink[]; attempt: Attempt };
