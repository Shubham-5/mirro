import { OBJECT_DEFAULTS } from '@mirro/board-model';
import type { BoardObject, ObjectType } from '@mirro/contracts';
import type { BoardSession } from '../session/boardSession';
import { panBy, toBoard } from '../utils/camera';
import { boundsOf, centerOf, contains, edgeTowards, rectBetween } from '../utils/geometry';
import { HIT_MARGIN } from '../constants';
import type { Point } from '../types';
import { CLICK_DISTANCE } from './constants';
import { resizeRect } from './resizeHandles';
import type { Gesture, Handle } from './types';

const boardPoint = (session: BoardSession, screen: Point) =>
  toBoard(session.ui.getState().camera, screen);

export function panGesture(session: BoardSession, start: Point): Gesture {
  const { camera } = session.ui.getState();
  const move = (screen: Point) =>
    session.ui.setState({ camera: panBy(camera, screen.x - start.x, screen.y - start.y) });
  return { move, end: move };
}

export function marqueeGesture(session: BoardSession, start: Point, keep: boolean): Gesture {
  const origin = boardPoint(session, start);
  const initial = keep ? [...session.ui.getState().selection] : [];
  session.select(initial);
  return {
    move(screen) {
      const marquee = rectBetween(origin, boardPoint(session, screen));
      const inside = session.scene.inArea(marquee).filter((object) => {
        const bounds = session.scene.boundsFor(object);
        // A frame is usually larger than the selection, so it must be enclosed completely.
        return (
          object.type !== 'frame' ||
          (contains(marquee, bounds) &&
            contains(marquee, { x: bounds.x + bounds.w, y: bounds.y + bounds.h }))
        );
      });
      session.ui.setState({ marquee });
      session.select([...initial, ...inside.map((object) => object.id)]);
    },
    end: () => session.ui.setState({ marquee: null }),
  };
}

export function moveGesture(session: BoardSession, start: Point): Gesture {
  const origin = boardPoint(session, start);
  const moving = withFrameContents(session, session.ui.getState().selection);
  const endUndoStep = session.beginUndoStep();
  const move = (screen: Point) => {
    const point = boardPoint(session, screen);
    session.batch(() => {
      for (const { id, x, y } of moving) {
        session.update(id, { x: x + point.x - origin.x, y: y + point.y - origin.y });
      }
    });
  };
  return {
    move,
    end(screen) {
      if (distance(start, screen) >= CLICK_DISTANCE) move(screen);
      endUndoStep();
    },
  };
}

/** Moving a frame takes along everything whose centre is inside it. */
function withFrameContents(session: BoardSession, ids: ReadonlySet<string>): BoardObject[] {
  const moving = new Map<string, BoardObject>();
  for (const id of ids) {
    const object = session.scene.get(id);
    if (!object) continue;
    moving.set(id, object);
    if (object.type !== 'frame') continue;
    const frame = boundsOf(object);
    for (const inside of session.scene.inArea(frame)) {
      if (contains(frame, centerOf(session.scene.boundsFor(inside)))) moving.set(inside.id, inside);
    }
  }
  return [...moving.values()];
}

export function resizeGesture(
  session: BoardSession,
  start: Point,
  object: BoardObject,
  handle: Handle,
): Gesture {
  const origin = boardPoint(session, start);
  const initial = boundsOf(object);
  const endUndoStep = session.beginUndoStep();
  const move = (screen: Point) => {
    const point = boardPoint(session, screen);
    session.update(object.id, resizeRect(initial, handle, point.x - origin.x, point.y - origin.y));
  };
  return {
    move,
    end(screen) {
      move(screen);
      endUndoStep();
    },
  };
}

/** Drag to choose the size, or click for the default size centred on the pointer. */
export function drawShapeGesture(
  session: BoardSession,
  start: Point,
  type: Exclude<ObjectType, 'connector'>,
): Gesture {
  const origin = boardPoint(session, start);
  return {
    move: (screen) =>
      session.ui.setState({ marquee: rectBetween(origin, boardPoint(session, screen)) }),
    end(screen) {
      const { w, h } = OBJECT_DEFAULTS[type];
      const isClick = distance(start, screen) < CLICK_DISTANCE;
      const rect = isClick
        ? { x: origin.x - w / 2, y: origin.y - h / 2, w, h }
        : rectBetween(origin, boardPoint(session, screen));
      const id = session.create({ type, ...rect });
      session.select([id]);
      session.ui.setState({ marquee: null, tool: 'select', editingId: id });
    },
  };
}

export function connectorGesture(session: BoardSession, start: Point): Gesture {
  const origin = boardPoint(session, start);
  const from = attachableAt(session, origin);
  const preview = (screen: Point) => {
    const point = boardPoint(session, screen);
    const to = attachableAt(session, point);
    const target = to && to.id !== from?.id ? to : null;
    return {
      target,
      start: from ? edgeTowards(from, point) : origin,
      end: target ? edgeTowards(target, from ? centerOf(boundsOf(from)) : origin) : point,
    };
  };
  return {
    move(screen) {
      const { start: lineStart, end } = preview(screen);
      session.ui.setState({ draftConnector: { start: lineStart, end } });
    },
    end(screen) {
      const { start: lineStart, end, target } = preview(screen);
      session.ui.setState({ draftConnector: null, tool: 'select' });
      if (distance(start, screen) < CLICK_DISTANCE) return;
      const id = session.create({
        type: 'connector',
        x: lineStart.x,
        y: lineStart.y,
        w: end.x - lineStart.x,
        h: end.y - lineStart.y,
        from: from?.id ?? null,
        to: target?.id ?? null,
      });
      session.select([id]);
    },
  };
}

function attachableAt(session: BoardSession, point: Point): BoardObject | null {
  const hit = session.scene.hit(point, HIT_MARGIN / session.ui.getState().camera.zoom);
  return hit && hit.type !== 'connector' ? hit : null;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
