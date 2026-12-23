import { createObject, deleteObjects, getObjects, updateObject } from '@mirro/board-model';
import {
  can,
  type CreateObjectInput,
  type PatchObjectInput,
  type Role,
  type UserProfile,
} from '@mirro/contracts';
import { IndexeddbPersistence } from 'y-indexeddb';
import { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import { BoardConnection } from './boardConnection';
import { createBoardUi } from './boardStore';
import { UNDO_GROUP_MS } from './constants';
import { fitTo } from '../utils/camera';
import { unionOf } from '../utils/geometry';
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

  private readonly awareness = new Awareness(this.doc);
  private readonly storage: IndexeddbPersistence;
  private readonly connection: BoardConnection;
  private readonly undoManager = new Y.UndoManager(getObjects(this.doc), {
    trackedOrigins: new Set([LOCAL]),
    captureTimeout: UNDO_GROUP_MS,
  });

  constructor({ boardId, user, token }: SessionOptions) {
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
      onSynced: () => this.showContent(),
    });

    const updateUndoState = () =>
      this.ui.setState({
        canUndo: this.undoManager.canUndo(),
        canRedo: this.undoManager.canRedo(),
      });
    this.undoManager.on('stack-item-added', updateUndoState);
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
    this.undoManager.undo();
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

  zoomToContent(): void {
    const content = unionOf(this.scene.all().map((object) => this.scene.boundsFor(object)));
    if (!content) return;
    this.ui.setState({ camera: fitTo(content, window.innerWidth, window.innerHeight) });
  }

  destroy(): void {
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    this.connection.destroy();
    this.presence.destroy();
    this.awareness.destroy();
    this.undoManager.destroy();
    this.scene.destroy();
    void this.storage.destroy();
    this.doc.destroy();
  }

  private showContent(): void {
    if (this.ui.getState().loaded) return;
    this.zoomToContent();
    this.ui.setState({ loaded: true });
  }

  private readonly handleOnline = () => this.connection.retryNow();
  private readonly handleOffline = () => this.connection.dropConnection();

  /** Someone else may delete what we have selected or are typing in. */
  private readonly forgetDeletedObjects = () => {
    const { selection, editingId } = this.ui.getState();
    const remaining = [...selection].filter((id) => this.scene.get(id));
    if (remaining.length !== selection.size) this.select(remaining);
    if (editingId && !this.scene.get(editingId)) this.ui.setState({ editingId: null });
  };
}
