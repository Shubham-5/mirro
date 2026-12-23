import type { BoardObject } from '@mirro/contracts';
import type { Rect, Segment } from '../../types';
import { boundsOf, connectorSegment } from '../../utils/geometry';
import {
  FONT_FAMILY,
  INK,
  LINE_HEIGHT,
  OUTLINE,
  PAPER,
  SMALLEST_READABLE_PX,
  TEXT_PADDING,
} from './constants';
import { layoutText } from './textLayout';

type Context = CanvasRenderingContext2D;
type Find = (id: string) => BoardObject | undefined;

/** Draws one object in board coordinates. `zoom` only decides how much detail is worth drawing. */
export function drawObject(context: Context, object: BoardObject, find: Find, zoom: number): void {
  const bounds = boundsOf(object);
  switch (object.type) {
    case 'sticky':
      context.fillStyle = 'rgba(28, 36, 48, 0.12)';
      context.fillRect(bounds.x + 2, bounds.y + 4, bounds.w, bounds.h);
      context.fillStyle = object.color;
      context.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      return drawText(context, object, bounds, zoom);
    case 'rect':
      context.beginPath();
      context.roundRect(bounds.x, bounds.y, bounds.w, bounds.h, 6);
      paintShape(context, object.color);
      return drawText(context, object, bounds, zoom);
    case 'ellipse':
      context.beginPath();
      context.ellipse(
        bounds.x + bounds.w / 2,
        bounds.y + bounds.h / 2,
        bounds.w / 2,
        bounds.h / 2,
        0,
        0,
        Math.PI * 2,
      );
      paintShape(context, object.color);
      return drawText(context, object, bounds, zoom);
    case 'text':
      return drawText(context, object, bounds, zoom);
    case 'frame':
      return drawFrame(context, object, bounds, zoom);
    case 'connector': {
      const segment = connectorSegment(object, find);
      drawArrow(context, segment, object.color);
      return drawConnectorLabel(context, object.text, segment, zoom);
    }
  }
}

export function drawArrow(context: Context, { start, end }: Segment, color: string): void {
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const headLength = 11;
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(start.x, start.y);
  context.lineTo(end.x - Math.cos(angle) * headLength, end.y - Math.sin(angle) * headLength);
  context.stroke();
  context.beginPath();
  context.moveTo(end.x, end.y);
  for (const side of [-0.45, 0.45]) {
    context.lineTo(
      end.x - Math.cos(angle + side) * headLength,
      end.y - Math.sin(angle + side) * headLength,
    );
  }
  context.fill();
}

function paintShape(context: Context, color: string): void {
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = OUTLINE;
  context.lineWidth = 1.5;
  context.stroke();
}

function drawText(context: Context, object: BoardObject, bounds: Rect, zoom: number): void {
  if (!object.text) return;
  const { fontSize, lines } = layoutText(object);
  if (fontSize * zoom < SMALLEST_READABLE_PX) return;

  const isPlainText = object.type === 'text';
  const lineHeight = fontSize * LINE_HEIGHT;
  context.font = `${fontSize}px ${FONT_FAMILY}`;
  context.fillStyle = isPlainText ? object.color : INK;
  context.textBaseline = 'middle';
  context.textAlign = isPlainText ? 'left' : 'center';
  const x = isPlainText ? bounds.x + TEXT_PADDING : bounds.x + bounds.w / 2;
  const top = isPlainText
    ? bounds.y + TEXT_PADDING
    : bounds.y + (bounds.h - lines.length * lineHeight) / 2;
  lines.forEach((line, i) => context.fillText(line, x, top + (i + 0.5) * lineHeight));
}

function drawFrame(context: Context, object: BoardObject, bounds: Rect, zoom: number): void {
  context.fillStyle = 'rgba(255, 255, 255, 0.7)';
  context.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
  context.strokeStyle = object.color;
  context.lineWidth = 1.5;
  context.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
  if (14 * zoom < SMALLEST_READABLE_PX) return;
  context.font = `600 14px ${FONT_FAMILY}`;
  context.fillStyle = INK;
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  context.fillText(object.text || 'Frame', bounds.x, bounds.y - 8, bounds.w);
}

function drawConnectorLabel(
  context: Context,
  text: string,
  { start, end }: Segment,
  zoom: number,
): void {
  if (!text || 13 * zoom < SMALLEST_READABLE_PX) return;
  context.font = `13px ${FONT_FAMILY}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const x = (start.x + end.x) / 2;
  const y = (start.y + end.y) / 2;
  const width = context.measureText(text).width + 8;
  context.fillStyle = PAPER;
  context.fillRect(x - width / 2, y - 9, width, 18);
  context.fillStyle = INK;
  context.fillText(text, x, y);
}
