import type { ObjectType } from '@mirro/contracts';

type Defaults = { w: number; h: number; color: string };

export const OBJECT_DEFAULTS: Record<ObjectType, Defaults> = {
  sticky: { w: 180, h: 180, color: '#ffe08a' },
  rect: { w: 180, h: 100, color: '#cfe3ff' },
  ellipse: { w: 160, h: 110, color: '#d6f5dd' },
  text: { w: 220, h: 40, color: '#1f2933' },
  connector: { w: 160, h: 0, color: '#52606d' },
  frame: { w: 640, h: 420, color: '#9aa5b1' },
};
