/**
 * Every WebSocket message starts with one of these numbers.
 * Sync and Awareness match the standard y-protocols values.
 */
export const MessageType = {
  Sync: 0,
  Awareness: 1,
  /** Client to server, first message: the login token. */
  Authenticate: 2,
  /** Server to client: the role this connection holds. Sent again when it changes. */
  Role: 3,
  /** Server to client, at a fixed interval. Silence tells the client the connection is dead. */
  Heartbeat: 4,
  /** Server to client: load the comments again. They are not part of the live document. */
  CommentsChanged: 5,
  /** Server to client: load the list of AI jobs again. */
  AiJobsChanged: 6,
  /** Server to client: another message, gzipped because it is large. */
  Compressed: 7,
} as const;

/** Messages without content: they only say what to load again. */
export type NewsMessage = typeof MessageType.CommentsChanged | typeof MessageType.AiJobsChanged;

/**
 * Short, because a proxy in front of the server may only report that a browser has left when the
 * server next sends it something. Until then others still see that person's cursor.
 */
export const HEARTBEAT_INTERVAL_MS = 3_000;
/** After this long without hearing anything, both sides treat the connection as lost. */
export const SILENCE_LIMIT_MS = 30_000;

/** WebSocket close codes. The 4000-4999 range is reserved for applications. */
export const CloseCode = {
  Unauthenticated: 4401,
  Forbidden: 4403,
} as const;
