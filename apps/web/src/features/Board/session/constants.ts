import { HEARTBEAT_INTERVAL_MS } from '@mirro/contracts';

export const FIRST_RETRY_MS = 500;
export const SLOWEST_RETRY_MS = 10_000;
/** Two missed heartbeats, plus some slack for a slow network. */
export const SILENCE_LIMIT_MS = HEARTBEAT_INTERVAL_MS * 2.5;

/** Edits closer together than this become one undo step. */
export const UNDO_GROUP_MS = 400;

export const CURSOR_INTERVAL_MS = 40;
export const CURSOR_COLORS = [
  '#c2410c',
  '#15803d',
  '#1d4ed8',
  '#7e22ce',
  '#be123c',
  '#0f766e',
  '#a16207',
];
