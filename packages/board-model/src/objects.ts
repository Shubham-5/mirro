import {
  OBJECT_TYPES,
  type BoardObject,
  type CreateObjectInput,
  type ObjectType,
  type PatchObjectInput,
} from '@mirro/contracts';
import * as Y from 'yjs';
import { OBJECT_DEFAULTS } from './defaults';
import { applyTextChange } from './text';

/**
 * Document shape:
 *
 *   doc.getMap('objects'): id -> Y.Map { type, x, y, w, h, color, z, from, to, text: Y.Text }
 *
 * Each object is its own Y.Map, so two people changing different fields of one object both keep
 * their change. When they change the same field, Yjs picks the same winner on every machine.
 */
export type ObjectFields = Y.Map<unknown>;

export const getObjects = (doc: Y.Doc) => doc.getMap<ObjectFields>('objects');

/** Adds an object and returns its id. `origin` says who made the edit; undo relies on it. */
export function createObject(
  doc: Y.Doc,
  input: CreateObjectInput & { id?: string },
  origin?: unknown,
): string {
  const { id = crypto.randomUUID(), type, text = '', ...fields } = input;
  const values = {
    ...OBJECT_DEFAULTS[type],
    x: 0,
    y: 0,
    // Newest on top. Equal values are settled by id, see compareStacking.
    z: Date.now(),
    from: null,
    to: null,
    ...withoutUndefined(fields),
  };

  doc.transact(() => {
    const object: ObjectFields = new Y.Map();
    object.set('type', type);
    for (const [key, value] of Object.entries(values)) object.set(key, value);
    object.set('text', new Y.Text(text));
    getObjects(doc).set(id, object);
  }, origin);
  return id;
}

/** Updates the given fields. Returns false when the object does not exist (any more). */
export function updateObject(
  doc: Y.Doc,
  id: string,
  patch: PatchObjectInput,
  origin?: unknown,
): boolean {
  const object = getObjects(doc).get(id);
  if (!object) return false;

  doc.transact(() => {
    const { text, ...fields } = patch;
    for (const [key, value] of Object.entries(withoutUndefined(fields))) {
      if (object.get(key) !== value) object.set(key, value);
    }
    if (text === undefined) return;
    const target = object.get('text');
    if (target instanceof Y.Text) applyTextChange(target, text);
    // Only a faulty client stores anything else. Repair it instead of failing on every edit.
    else object.set('text', new Y.Text(text));
  }, origin);
  return true;
}

export function deleteObjects(doc: Y.Doc, ids: Iterable<string>, origin?: unknown): void {
  const objects = getObjects(doc);
  doc.transact(() => {
    for (const id of ids) objects.delete(id);
  }, origin);
}

/**
 * Turns the board into exactly `wanted`, as one ordinary edit. Objects that stay are updated in
 * place and never recreated, so edits made elsewhere at the same time still merge with them.
 */
export function replaceObjects(doc: Y.Doc, wanted: BoardObject[], origin?: unknown): void {
  const wantedIds = new Set(wanted.map((object) => object.id));
  const unwanted = [...getObjects(doc).keys()].filter((id) => !wantedIds.has(id));
  doc.transact(() => {
    deleteObjects(doc, unwanted, origin);
    for (const { id, type, ...fields } of wanted) {
      const exists = updateObject(doc, id, fields, origin);
      if (!exists) createObject(doc, { id, type, ...fields }, origin);
    }
  }, origin);
}

/** Plain copy of one object, or null when the stored data is not a valid object. */
export function readObject(id: string, fields: ObjectFields): BoardObject | null {
  const type = fields.get('type') as ObjectType;
  if (!OBJECT_TYPES.includes(type)) return null;
  const defaults = OBJECT_DEFAULTS[type];
  return {
    id,
    type,
    x: toNumber(fields.get('x'), 0),
    y: toNumber(fields.get('y'), 0),
    w: toNumber(fields.get('w'), defaults.w),
    h: toNumber(fields.get('h'), defaults.h),
    text: String(fields.get('text') ?? ''),
    color: toStringOr(fields.get('color'), defaults.color),
    z: toNumber(fields.get('z'), 0),
    from: toStringOr(fields.get('from'), null),
    to: toStringOr(fields.get('to'), null),
  };
}

export function readObjects(doc: Y.Doc): BoardObject[] {
  const result: BoardObject[] = [];
  getObjects(doc).forEach((fields, id) => {
    const object = readObject(id, fields);
    if (object) result.push(object);
  });
  return result.sort(compareStacking);
}

/** Frames sit behind everything else. Ties are broken by id so every client draws the same order. */
export function compareStacking(a: BoardObject, b: BoardObject): number {
  const frameOrder = Number(b.type === 'frame') - Number(a.type === 'frame');
  return frameOrder || a.z - b.z || (a.id < b.id ? -1 : 1);
}

const toNumber = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const toStringOr = <T>(value: unknown, fallback: T) =>
  typeof value === 'string' ? value : fallback;

const withoutUndefined = (fields: object) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
