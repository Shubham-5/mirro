import type { BoardSession } from '../../session/boardSession';
import { HANDLE_SIZE } from '../../constants';
import { handlePositions } from '../../interactions/resizeHandles';
import type { Camera, Rect } from '../../types';
import { ACCENT, GRID_COLOR, GRID_STEP } from './constants';
import { drawArrow, drawObject } from './drawObject';

/** Redraws the board when something changed, at most once per screen refresh. */
export class CanvasRenderer {
  private readonly context: CanvasRenderingContext2D;
  private readonly cleanups: Array<() => void>;
  private frame = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly session: BoardSession,
  ) {
    this.context = canvas.getContext('2d')!;
    const resizeObserver = new ResizeObserver(this.requestDraw);
    resizeObserver.observe(canvas);
    this.cleanups = [
      session.scene.subscribe(this.requestDraw),
      session.ui.subscribe(this.requestDraw),
      () => resizeObserver.disconnect(),
    ];
    this.requestDraw();
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.cleanups.forEach((cleanup) => cleanup());
  }

  private readonly requestDraw = () => {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  };

  private draw(): void {
    const { context, canvas, session } = this;
    const { camera, editingId, draftConnector } = session.ui.getState();
    const { scene } = session;
    const ratio = window.devicePixelRatio;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (
      canvas.width !== Math.round(width * ratio) ||
      canvas.height !== Math.round(height * ratio)
    ) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }

    const scale = camera.zoom * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.setTransform(scale, 0, 0, scale, -camera.x * scale, -camera.y * scale);

    const view = { x: camera.x, y: camera.y, w: width / camera.zoom, h: height / camera.zoom };
    this.drawGrid(view, camera);
    for (const object of scene.inArea(view)) {
      // The text box on top shows the text while it is being typed.
      const visible = object.id === editingId ? { ...object, text: '' } : object;
      drawObject(context, visible, scene.get, camera.zoom);
    }
    if (draftConnector) drawArrow(context, draftConnector, ACCENT);
    this.drawSelection(camera);
  }

  private drawGrid(view: Rect, { zoom }: Camera): void {
    if (zoom < 0.4) return;
    const { context } = this;
    const dot = 1.5 / zoom;
    context.fillStyle = GRID_COLOR;
    const firstX = Math.floor(view.x / GRID_STEP) * GRID_STEP;
    const firstY = Math.floor(view.y / GRID_STEP) * GRID_STEP;
    for (let x = firstX; x < view.x + view.w; x += GRID_STEP) {
      for (let y = firstY; y < view.y + view.h; y += GRID_STEP) {
        context.fillRect(x, y, dot, dot);
      }
    }
  }

  private drawSelection({ zoom }: Camera): void {
    const { context, session } = this;
    const { selection, marquee } = session.ui.getState();
    context.strokeStyle = ACCENT;
    context.lineWidth = 1.5 / zoom;
    for (const id of selection) {
      const object = session.scene.get(id);
      if (!object) continue;
      const { x, y, w, h } = session.scene.boundsFor(object);
      context.strokeRect(x, y, w, h);
    }

    const [onlyId] = selection;
    const single = selection.size === 1 && onlyId ? session.scene.get(onlyId) : undefined;
    if (single && single.type !== 'connector' && session.canEdit) {
      const size = HANDLE_SIZE / zoom;
      context.fillStyle = '#ffffff';
      for (const { x, y } of handlePositions(session.scene.boundsFor(single))) {
        context.fillRect(x - size / 2, y - size / 2, size, size);
        context.strokeRect(x - size / 2, y - size / 2, size, size);
      }
    }
    if (marquee) {
      context.fillStyle = 'rgba(47, 111, 237, 0.08)';
      context.fillRect(marquee.x, marquee.y, marquee.w, marquee.h);
      context.strokeRect(marquee.x, marquee.y, marquee.w, marquee.h);
    }
  }
}
