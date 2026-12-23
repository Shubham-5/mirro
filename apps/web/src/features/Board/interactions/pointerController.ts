import type { BoardSession } from '../session/boardSession';
import { panBy, toBoard, zoomAt } from '../utils/camera';
import { HIT_MARGIN } from '../constants';
import type { Point } from '../types';
import {
  connectorGesture,
  drawShapeGesture,
  marqueeGesture,
  moveGesture,
  panGesture,
  resizeGesture,
} from './gestures';
import { cursorFor, findHandle } from './resizeHandles';
import type { Gesture } from './types';

/** Turns mouse, touch and wheel events on the canvas into gestures. */
export class PointerController {
  private gesture: Gesture | null = null;
  private frame = 0;
  /** Set by the keyboard handler while the space bar is down. */
  spaceHeld = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly session: BoardSession,
  ) {
    canvas.addEventListener('pointerdown', this.handleDown);
    canvas.addEventListener('pointermove', this.handleMove);
    canvas.addEventListener('pointerup', this.handleUp);
    canvas.addEventListener('pointercancel', this.handleUp);
    canvas.addEventListener('pointerleave', this.handleLeave);
    canvas.addEventListener('dblclick', this.handleDoubleClick);
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    const { canvas } = this;
    canvas.removeEventListener('pointerdown', this.handleDown);
    canvas.removeEventListener('pointermove', this.handleMove);
    canvas.removeEventListener('pointerup', this.handleUp);
    canvas.removeEventListener('pointercancel', this.handleUp);
    canvas.removeEventListener('pointerleave', this.handleLeave);
    canvas.removeEventListener('dblclick', this.handleDoubleClick);
    canvas.removeEventListener('wheel', this.handleWheel);
  }

  private readonly handleDown = (event: PointerEvent) => {
    if (this.gesture || event.button === 2) return;
    // Finishes typing: the text box closes when it loses focus.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.canvas.setPointerCapture(event.pointerId);
    this.gesture = this.startGesture(event);
  };

  private startGesture(event: PointerEvent): Gesture {
    const { session } = this;
    const { tool, selection, camera } = session.ui.getState();
    const screen = this.positionOf(event);

    if (event.button === 1 || this.spaceHeld || tool === 'hand') return panGesture(session, screen);
    if (tool === 'connector') return connectorGesture(session, screen);
    if (tool !== 'select') return drawShapeGesture(session, screen, tool);

    const point = toBoard(camera, screen);
    const resizing = this.resizeTarget(point);
    if (resizing) return resizeGesture(session, screen, resizing.object, resizing.handle);

    const hit = session.scene.hit(point, HIT_MARGIN / camera.zoom);
    if (!hit) return marqueeGesture(session, screen, event.shiftKey);

    if (event.shiftKey) {
      const next = new Set(selection);
      if (!next.delete(hit.id)) next.add(hit.id);
      session.select(next);
    } else if (!selection.has(hit.id)) {
      session.select([hit.id]);
    }
    return session.canEdit ? moveGesture(session, screen) : panGesture(session, screen);
  }

  private readonly handleMove = (event: PointerEvent) => {
    const screen = this.positionOf(event);
    this.session.presence.moveCursor(toBoard(this.session.ui.getState().camera, screen));
    if (!this.gesture) {
      this.canvas.style.cursor = this.cursorAt(screen);
      return;
    }
    // The mouse reports faster than the screen refreshes; only the latest position matters.
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.gesture?.move(screen));
  };

  private readonly handleUp = (event: PointerEvent) => {
    cancelAnimationFrame(this.frame);
    const { gesture } = this;
    this.gesture = null;
    gesture?.end(this.positionOf(event));
  };

  private readonly handleLeave = () => this.session.presence.moveCursor(null);

  private readonly handleDoubleClick = (event: MouseEvent) => {
    const { session } = this;
    if (!session.canEdit) return;
    const { camera } = session.ui.getState();
    const point = toBoard(camera, this.positionOf(event));
    const hit = session.scene.hit(point, HIT_MARGIN / camera.zoom);
    if (hit) session.ui.setState({ editingId: hit.id });
  };

  private readonly handleWheel = (event: WheelEvent) => {
    event.preventDefault();
    const { ui } = this.session;
    const { camera } = ui.getState();
    // Browsers report a trackpad pinch as a wheel event with ctrl held.
    const next =
      event.ctrlKey || event.metaKey
        ? zoomAt(camera, this.positionOf(event), Math.exp(-event.deltaY * 0.005))
        : panBy(camera, -event.deltaX, -event.deltaY);
    ui.setState({ camera: next });
  };

  private resizeTarget(point: Point) {
    const { scene, ui, canEdit } = this.session;
    const { selection, camera } = ui.getState();
    const [id] = selection;
    const object = selection.size === 1 && id ? scene.get(id) : undefined;
    if (!object || object.type === 'connector' || !canEdit) return null;
    const handle = findHandle(scene.boundsFor(object), point, camera.zoom);
    return handle && { object, handle };
  }

  private cursorAt(screen: Point): string {
    const { tool, camera } = this.session.ui.getState();
    if (this.spaceHeld || tool === 'hand') return 'grab';
    if (tool !== 'select') return 'crosshair';
    const point = toBoard(camera, screen);
    const resizing = this.resizeTarget(point);
    if (resizing) return cursorFor(resizing.handle);
    return this.session.scene.hit(point, HIT_MARGIN / camera.zoom) ? 'move' : 'default';
  }

  private positionOf(event: MouseEvent): Point {
    const { left, top } = this.canvas.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  }
}
