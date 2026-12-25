import { createObject, deleteObjects, getObjects, updateObject } from '@mirro/board-model';
import {
  can,
  type BoardObject,
  type CreateObjectInput,
  type PatchObjectInput,
  type Role,
  type UserProfile,
} from '@mirro/contracts';
import { IndexeddbPersistence } from 'y-indexeddb';
import { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import { undoAiJob } from '@/endpoints/aiJobs';
import { BoardConnection } from './boardConnection';
import { createBoardUi } from './boardStore';
import { UNDO_GROUP_MS } from './constants';
import { fitTo, toBoard } from '../utils/camera';
import { unionOf } from '../utils/geometry';
import type { Point } from '../types';
import { Presence } from './presence';
import { Scene } from './scene';

/** Marks edits made in this tab. Undo looks only at these, so it never undoes other people. */
const LOCAL = Symbol('local');

type SessionOptions = { boardId: string; user: UserProfile; token: string };

/** Everything behind one open board. React components read from it and call its methods. */
export class BoardSession {
  readonly doc = new Y.Doc();
  readonly scene = new Scene(this.doc);
  readonly ui: ReturnType<typeof createBoardUi>;
  readonly presence: Presence;

  private readonly boardId: string;
  private readonly awareness = new Awareness(this.doc);
  private readonly storage: IndexeddbPersistence;
  private readonly connection: BoardConnection;
  private readonly undoManager = new Y.UndoManager(getObjects(this.doc), {
    trackedOrigins: new Set([LOCAL]),
    captureTimeout: UNDO_GROUP_MS,
  });

  constructor({ boardId, user, token }: SessionOptions) {
    this.boardId = boardId;
    // Remembered so that someone who opens the board offline can still edit it.
    const roleKey = `mirro:role:${user.id}:${boardId}`;
    this.ui = createBoardUi(localStorage.getItem(roleKey) as Role | null);
    this.presence = new Presence(this.awareness, user);

    this.storage = new IndexeddbPersistence(`mirro:${user.id}:${boardId}`, this.doc);
    this.storage.on('synced', () => {
      if (this.scene.size > 0) this.showContent();
    });
    this.connection = new BoardConnection({
      url: `${window.location.origin.replace(/^http/, 'ws')}/sync/${boardId}`,
      token,
      doc: this.doc,
      awareness: this.awareness,
      onStatus: (status) => this.ui.setState({ status }),
      onRole: (role) => {
        localStorage.setItem(roleKey, role);
        this.ui.setState({ role });
        if (!this.canEdit) this.ui.setState({ tool: 'select', editingId: null });
      },
      onSynced: () => {
        this.showContent();
        // These may have changed while we were away.
        this.reloadComments();
        this.reloadAiJobs();
      },
      onCommentsChanged: () => this.reloadComments(),
      onAiJobsChanged: () => this.reloadAiJobs(),
    });

    const updateUndoState = () =>
      this.ui.setState({
        canUndo: this.undoManager.canUndo(),
        canRedo: this.undoManager.canRedo(),
      });
    this.undoManager.on('stack-item-added', updateUndoState);
    this.undoManager.on('stack-item-added', this.forgetAiUndo);
    this.undoManager.on('stack-item-updated', this.forgetAiUndo);
    this.undoManager.on('stack-item-popped', updateUndoState);
    this.scene.subscribe(this.forgetDeletedObjects);
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
  }

  get canEdit(): boolean {
    return can(this.ui.getState().role, 'board:edit');
  }

  create(input: CreateObjectInput & { id?: string }): string {
    return createObject(this.doc, input, LOCAL);
  }

  update(id: string, patch: PatchObjectInput): void {
    updateObject(this.doc, id, patch, LOCAL);
  }

  delete(ids: Iterable<string>): void {
    deleteObjects(this.doc, ids, LOCAL);
  }

  /** Makes several edits arrive at everyone together. */
  batch(edits: () => void): void {
    this.doc.transact(edits, LOCAL);
  }

  undo(): void {
    const { aiUndoId } = this.ui.getState();
    if (!aiUndoId) {
      this.undoManager.undo();
      return;
    }
    this.forgetAiUndo();
    // The AI panel shows the new state, or still offers the undo when this failed.
    undoAiJob(this.boardId, aiUndoId).catch(() => this.reloadAiJobs());
  }

  redo(): void {
    this.undoManager.redo();
  }

  /** Until the returned function is called, everything becomes one undo step (one drag). */
  beginUndoStep(): () => void {
    this.undoManager.stopCapturing();
    this.undoManager.captureTimeout = Infinity;
    return () => {
      this.undoManager.stopCapturing();
      this.undoManager.captureTimeout = UNDO_GROUP_MS;
    };
  }

  select(ids: Iterable<string>): void {
    this.ui.setState({ selection: new Set(ids) });
  }

  openComments(objectId: string): void {
    this.ui.setState({
      commentingOn: objectId,
      selection: new Set([objectId]),
      aiOpen: false,
    });
  }

  closeComments(): void {
    this.ui.setState({ commentingOn: null });
  }

  reloadComments(): void {
    this.ui.setState(({ commentsVersion }) => ({ commentsVersion: commentsVersion + 1 }));
  }

  openAi(): void {
    this.ui.setState({ aiOpen: true, commentingOn: null });
  }

  closeAi(): void {
    this.ui.setState({ aiOpen: false });
  }

  reloadAiJobs(): void {
    this.ui.setState(({ aiJobsVersion }) => ({ aiJobsVersion: aiJobsVersion + 1 }));
  }

  /**
   * Makes the next undo take back the AI result that just finished, unless another edit comes
   * first. `undoable` are all results that can still be undone: others may have been quicker.
   */
  updateAiUndo(undoable: string[], justFinished?: string): void {
    const { aiUndoId } = this.ui.getState();
    if (justFinished) this.ui.setState({ aiUndoId: justFinished });
    else if (aiUndoId && !undoable.includes(aiUndoId)) this.forgetAiUndo();
  }

  /** Moves the view so that these objects are in the middle. */
  showObjects(ids: string[]): void {
    this.zoomToAll(ids.flatMap((id) => this.scene.get(id) ?? []));
  }

  viewCenter(): Point {
    const middle = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    return toBoard(this.ui.getState().camera, middle);
  }

  zoomToContent(): void {
    this.zoomToAll(this.scene.all());
  }

  destroy(): void {
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    this.presence.destroy();
    // Before the connection, so that it can still tell the others we have left.
    this.awareness.destroy();
    this.connection.destroy();
    this.undoManager.destroy();
    this.scene.destroy();
    void this.storage.destroy();
    this.doc.destroy();
  }

  private zoomToAll(objects: BoardObject[]): void {
    const area = unionOf(objects.map((object) => this.scene.boundsFor(object)));
    if (!area) return;
    this.ui.setState({ camera: fitTo(area, window.innerWidth, window.innerHeight) });
  }

  private showContent(): void {
    if (this.ui.getState().loaded) return;
    this.zoomToContent();
    this.ui.setState({ loaded: true });
  }

  private readonly forgetAiUndo = () => this.ui.setState({ aiUndoId: null });

  private readonly handleOnline = () => this.connection.retryNow();
  private readonly handleOffline = () => this.connection.dropConnection();

  /** Someone else may delete what we have selected, are typing in or commenting on. */
  private readonly forgetDeletedObjects = () => {
    const { selection, editingId, commentingOn } = this.ui.getState();
    const remaining = [...selection].filter((id) => this.scene.get(id));
    if (remaining.length !== selection.size) this.select(remaining);
    if (editingId && !this.scene.get(editingId)) this.ui.setState({ editingId: null });
    if (commentingOn && !this.scene.get(commentingOn)) this.closeComments();
  };
}
