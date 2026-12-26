import type { BoardObject } from '@mirro/contracts';
import type { Scene } from '../../../session/scene';
import type { Rect } from '../../../types';
import { boundsOf, connectorSegment } from '../../../utils/geometry';
import { FONT_FAMILY, INK, PAPER } from '../../Canvas/constants';
import { arrowShape, placeText } from '../../Canvas/placement';
import { textWidth } from '../../Canvas/textLayout';

type Attributes = Record<string, string | number>;

const OUTLINE = { stroke: INK, 'stroke-opacity': 0.35, 'stroke-width': 1.5 };

/** The board as shapes and text. Mirrors drawObject, which does the same for the canvas. */
export function createSvg(scene: Scene, area: Rect): string {
  const { x, y, w, h } = area;
  const objects = scene.all().map((object) => objectToSvg(object, scene));
  return element(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      width: w,
      height: h,
      viewBox: `${x} ${y} ${w} ${h}`,
      'font-family': FONT_FAMILY,
    },
    element('rect', { ...sizeOf(area), fill: PAPER }) + objects.join(''),
  );
}

function objectToSvg(object: BoardObject, scene: Scene): string {
  const bounds = boundsOf(object);
  const { color: fill } = object;
  switch (object.type) {
    case 'sticky':
      return (
        element('rect', {
          ...sizeOf({ ...bounds, x: bounds.x + 2, y: bounds.y + 4 }),
          fill: INK,
          'fill-opacity': 0.12,
        }) +
        element('rect', { ...sizeOf(bounds), fill }) +
        textToSvg(object, bounds)
      );
    case 'rect':
      return (
        element('rect', { ...sizeOf(bounds), rx: 6, fill, ...OUTLINE }) + textToSvg(object, bounds)
      );
    case 'ellipse': {
      const rx = bounds.w / 2;
      const ry = bounds.h / 2;
      const ellipse = { cx: bounds.x + rx, cy: bounds.y + ry, rx, ry, fill, ...OUTLINE };
      return element('ellipse', ellipse) + textToSvg(object, bounds);
    }
    case 'text':
      return textToSvg(object, bounds);
    case 'frame':
      return frameToSvg(object, bounds);
    case 'connector':
      return connectorToSvg(object, scene);
  }
}

function textToSvg(object: BoardObject, bounds: Rect): string {
  if (!object.text) return '';
  const { fontSize, color, align, lines } = placeText(object, bounds);
  const anchor = align === 'center' ? 'middle' : 'start';
  return lines
    .map(({ text, x, y }) => {
      const position = { x, y, 'dominant-baseline': 'central', 'text-anchor': anchor };
      return element('text', { ...position, 'font-size': fontSize, fill: color }, escape(text));
    })
    .join('');
}

function frameToSvg({ text, color }: BoardObject, bounds: Rect): string {
  const title = text || 'Frame';
  const squeeze: Attributes =
    textWidth(title, `600 14px ${FONT_FAMILY}`) > bounds.w
      ? { textLength: bounds.w, lengthAdjust: 'spacingAndGlyphs' }
      : {};
  return (
    element('rect', {
      ...sizeOf(bounds),
      fill: '#ffffff',
      'fill-opacity': 0.7,
      stroke: color,
      'stroke-width': 1.5,
    }) +
    element(
      'text',
      {
        x: bounds.x,
        y: bounds.y - 8,
        'font-size': 14,
        'font-weight': 600,
        fill: INK,
        ...squeeze,
      },
      escape(title),
    )
  );
}

function connectorToSvg(connector: BoardObject, scene: Scene): string {
  const segment = connectorSegment(connector, scene.get);
  const { start, end } = segment;
  const { neck, head } = arrowShape(segment);
  const { color, text } = connector;
  const arrow =
    element('line', {
      x1: start.x,
      y1: start.y,
      x2: neck.x,
      y2: neck.y,
      stroke: color,
      'stroke-width': 2,
    }) +
    element('polygon', {
      points: [end, ...head].map(({ x, y }) => `${x},${y}`).join(' '),
      fill: color,
    });
  if (!text) return arrow;
  const x = (start.x + end.x) / 2;
  const y = (start.y + end.y) / 2;
  const width = textWidth(text, `13px ${FONT_FAMILY}`) + 8;
  const position = { x, y, 'dominant-baseline': 'central', 'text-anchor': 'middle' };
  return (
    arrow +
    element('rect', { ...sizeOf({ x: x - width / 2, y: y - 9, w: width, h: 18 }), fill: PAPER }) +
    element('text', { ...position, 'font-size': 13, fill: INK }, escape(text))
  );
}

const sizeOf = ({ x, y, w, h }: Rect) => ({ x, y, width: w, height: h });

function element(name: string, attributes: Attributes, content = ''): string {
  const list = Object.entries(attributes).map(([key, value]) => ` ${key}="${escape(value)}"`);
  return `<${name}${list.join('')}>${content}</${name}>`;
}

/** Text comes from users, so nothing in it may turn into markup. */
function escape(value: string | number): string {
  return (
    String(value)
      // XML does not allow these characters at all, not even escaped.
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  );
}
