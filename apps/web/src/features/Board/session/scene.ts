import { compareStacking, getObjects, readObject } from '@mirro/board-model';
import type { BoardObject } from '@mirro/contracts';
import RBush from 'rbush';
import type * as Y from 'yjs';
import {
  boundsOf,
  connectorSegment,
  contains,
  distanceToSegment,
  rectBetween,
} from '../utils/geometry';
import { FRAME_TITLE_HEIGHT } from '../constants';
import type { Point, Rect } from '../types';

type IndexEntry = { minX: number; minY: number; maxX: number; maxY: number; id: string };

/**
 * A read-only view of the document, tuned for drawing. Only objects that changed are read again,
 * and a spatial index (R-tree) answers "what is in this area" without checking every object.
 */
export class Scene {
  private readonly objects = new Map<string, BoardObject>();
  private readonly index = new RBush<IndexEntry>();
  private readonly entries = new Map<string, IndexEntry>();
  /** Object id to the connectors attached to it, which must follow when it moves. */
  private readonly attached = new Map<string, Set<string>>();
  private readonly listeners = new Set<() => void>();

  constructor(private readonly doc: Y.Doc) {
    const stored = getObjects(doc);
    this.refresh(stored.keys());
    stored.observeDeep(this.handleChange);
  }

  get size() {
    return this.objects.size;
  }

  readonly get = (id: string) => this.objects.get(id);

  all(): BoardObject[] {
    return [...this.objects.values()].sort(compareStacking);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Everything touching `area`, bottom to top. */
  inArea(area: Rect): BoardObject[] {
    return this.index
      .search({ minX: area.x, minY: area.y, maxX: area.x + area.w, maxY: area.y + area.h })
      .map((entry) => this.objects.get(entry.id)!)
      .sort(compareStacking);
  }

  /** The topmost object at a point. `margin` makes thin things easier to hit. */
  hit(point: Point, margin: number): BoardObject | null {
    const nearby = this.inArea({
      x: point.x - margin,
      y: point.y - margin,
      w: margin * 2,
      h: margin * 2,
    });
    return nearby.findLast((object) => this.isHit(object, point, margin)) ?? null;
  }

  destroy(): void {
    getObjects(this.doc).unobserveDeep(this.handleChange);
    this.listeners.clear();
  }

  private isHit(object: BoardObject, point: Point, margin: number): boolean {
    const bounds = boundsOf(object);
    switch (object.type) {
      case 'connector': {
        const { start, end } = connectorSegment(object, this.get);
        return distanceToSegment(point, start, end) <= margin;
      }
      case 'ellipse': {
        const dx = (point.x - bounds.x - bounds.w / 2) / (bounds.w / 2 || 1);
        const dy = (point.y - bounds.y - bounds.h / 2) / (bounds.h / 2 || 1);
        return dx * dx + dy * dy <= 1;
      }
      case 'frame': {
        // Only the border and title, so that dragging inside a frame selects what is in it.
        const title = { ...bounds, y: bounds.y - FRAME_TITLE_HEIGHT, h: FRAME_TITLE_HEIGHT };
        return (
          contains(title, point) ||
          (contains(bounds, point, margin) && !contains(bounds, point, -margin))
        );
      }
      default:
        return contains(bounds, point);
    }
  }

  private readonly handleChange = (events: Y.YEvent<Y.AbstractType<unknown>>[]) => {
    const changed = new Set<string>();
    for (const event of events) {
      // An empty path means objects were added or removed; otherwise it starts with the object id.
      if (event.path.length === 0) event.changes.keys.forEach((_, id) => changed.add(id));
      else changed.add(String(event.path[0]));
    }
    this.refresh(changed);
    this.listeners.forEach((listener) => listener());
  };

  private refresh(ids: Iterable<string>): void {
    const stored = getObjects(this.doc);
    const reindex = new Set<string>();
    for (const id of ids) {
      const fields = stored.get(id);
      const previous = this.objects.get(id);
      const next = fields ? readObject(id, fields) : null;
      this.updateAttachments(id, previous, next);
      if (next) this.objects.set(id, next);
      else this.objects.delete(id);
      reindex.add(id);
      this.attached.get(id)?.forEach((connectorId) => reindex.add(connectorId));
    }
    // Building the tree in one go is much faster than adding thousands of entries one by one.
    if (this.entries.size === 0) {
      const entries = [...reindex].flatMap((id) => this.createEntry(id) ?? []);
      entries.forEach((entry) => this.entries.set(entry.id, entry));
      this.index.load(entries);
    } else {
      reindex.forEach((id) => this.reindex(id));
    }
  }

  private updateAttachments(
    id: string,
    previous: BoardObject | undefined,
    next: BoardObject | null,
  ): void {
    for (const target of [previous?.from, previous?.to]) {
      if (target) this.attached.get(target)?.delete(id);
    }
    for (const target of [next?.from, next?.to]) {
      if (!target) continue;
      const connectors = this.attached.get(target) ?? new Set();
      this.attached.set(target, connectors.add(id));
    }
  }

  private reindex(id: string): void {
    const previous = this.entries.get(id);
    if (previous) this.index.remove(previous);
    const next = this.createEntry(id);
    if (next) {
      this.index.insert(next);
      this.entries.set(id, next);
    } else {
      this.entries.delete(id);
    }
  }

  private createEntry(id: string): IndexEntry | null {
    const object = this.objects.get(id);
    if (!object) return null;
    const { x, y, w, h } = this.boundsFor(object);
    const top = object.type === 'frame' ? y - FRAME_TITLE_HEIGHT : y;
    return { id, minX: x, minY: top, maxX: x + w, maxY: y + h };
  }

  boundsFor(object: BoardObject): Rect {
    if (object.type !== 'connector') return boundsOf(object);
    const { start, end } = connectorSegment(object, this.get);
    return rectBetween(start, end);
  }
}
