import type { ShareLink } from '@mirro/contracts';

export type ShareBoardProps = { boardId: string; onClose: () => void };

/** Runs a change, then reloads the dialog or shows what went wrong. Tells whether it worked. */
export type Attempt = (action: () => Promise<unknown>) => Promise<boolean>;

export type ShareLinksProps = { boardId: string; links: ShareLink[]; attempt: Attempt };
