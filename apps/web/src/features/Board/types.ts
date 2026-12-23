import type { Point, Rect } from '@mirro/board-model';
import type { ObjectType, Role, UserProfile } from '@mirro/contracts';

export type BoardProps = { boardId: string; user: UserProfile };

export type { Point, Rect };
export type Segment = { start: Point; end: Point };

/** `x` and `y` are the board position shown in the top-left corner of the screen. */
export type Camera = { x: number; y: number; zoom: number };

export type Tool = 'select' | 'hand' | ObjectType;

/** `denied` is final: the login is invalid or access was removed. */
export type ConnectionStatus = 'connecting' | 'online' | 'offline' | 'denied';

/** State of this tab only. Nothing here is shared with other people. */
export type BoardUi = {
  tool: Tool;
  camera: Camera;
  selection: ReadonlySet<string>;
  editingId: string | null;
  /** The object whose comments are open. */
  commentingOn: string | null;
  /** Raised each time comments should be loaded again. */
  commentsVersion: number;
  aiOpen: boolean;
  aiJobsVersion: number;
  /** An AI result that is newer than this tab's own edits, so Ctrl+Z means that one. */
  aiUndoId: string | null;
  /** Shapes that exist only while dragging. */
  marquee: Rect | null;
  draftConnector: Segment | null;
  role: Role | null;
  status: ConnectionStatus;
  /** True once the board has content to show, from this device or the server. */
  loaded: boolean;
  canUndo: boolean;
  canRedo: boolean;
};

/** Someone else on the board. */
export type Person = {
  clientId: number;
  userId: string;
  name: string;
  color: string;
  cursor: Point | null;
};
