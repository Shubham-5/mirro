import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  createObject,
  deleteObjects,
  getObjects,
  readObjects,
  replaceObjects,
  updateObject,
} from '../src';

/** Two people with the same board, editing without seeing each other until `merge`. */
function twoPeople() {
  const anna = new Y.Doc();
  const ben = new Y.Doc();
  const merge = () => {
    Y.applyUpdate(ben, Y.encodeStateAsUpdate(anna));
    Y.applyUpdate(anna, Y.encodeStateAsUpdate(ben));
  };
  return { anna, ben, merge };
}

describe('board objects', () => {
  it('fills in defaults', () => {
    const doc = new Y.Doc();
    const id = createObject(doc, { type: 'sticky', x: 10, y: 20, text: 'Hi' });
    expect(readObjects(doc)).toMatchObject([
      { id, type: 'sticky', x: 10, y: 20, w: 180, h: 180, text: 'Hi', from: null },
    ]);
  });

  it('keeps both changes when two people edit different fields', () => {
    const { anna, ben, merge } = twoPeople();
    const id = createObject(anna, { type: 'rect', x: 0, y: 0 });
    merge();
    updateObject(anna, id, { x: 500 });
    updateObject(ben, id, { color: '#ff0000' });
    merge();
    expect(readObjects(anna)).toMatchObject([{ x: 500, color: '#ff0000' }]);
    expect(readObjects(anna)).toEqual(readObjects(ben));
  });

  it('agrees on one winner when two people edit the same field', () => {
    const { anna, ben, merge } = twoPeople();
    const id = createObject(anna, { type: 'rect' });
    merge();
    updateObject(anna, id, { x: 1 });
    updateObject(ben, id, { x: 2 });
    merge();
    expect(readObjects(anna)).toEqual(readObjects(ben));
    expect([1, 2]).toContain(readObjects(anna)[0]!.x);
  });

  it('keeps both insertions when two people type in the same note', () => {
    const { anna, ben, merge } = twoPeople();
    const id = createObject(anna, { type: 'sticky', text: 'plan' });
    merge();
    updateObject(anna, id, { text: 'The plan' });
    updateObject(ben, id, { text: 'plan B' });
    merge();
    expect(readObjects(anna)[0]!.text).toBe('The plan B');
    expect(readObjects(ben)[0]!.text).toBe('The plan B');
  });

  it('lets a delete win over a simultaneous edit', () => {
    const { anna, ben, merge } = twoPeople();
    const id = createObject(anna, { type: 'sticky' });
    merge();
    deleteObjects(anna, [id]);
    updateObject(ben, id, { x: 99 });
    merge();
    expect(readObjects(anna)).toEqual([]);
    expect(readObjects(ben)).toEqual([]);
  });

  it.each([
    ['sharing the first half', 'ok 😀 x', 'ok 😁 x'],
    ['sharing the second half', '\u{1F600}', '\u{1FA00}'],
    ['next to each other', '😀😀', '😀'],
  ])('keeps emoji whole when changing text: %s', (_case, before, after) => {
    const doc = new Y.Doc();
    const id = createObject(doc, { type: 'sticky', text: before });
    updateObject(doc, id, { text: after });
    expect(readObjects(doc)[0]!.text).toBe(after);
  });

  it('replaces the whole board, repairing text a faulty client stored', () => {
    const doc = new Y.Doc();
    const id = createObject(doc, { type: 'sticky', text: 'original' });
    const wanted = readObjects(doc);
    getObjects(doc).get(id)!.set('text', 'not a Y.Text');
    createObject(doc, { type: 'rect' });
    replaceObjects(doc, wanted);
    expect(readObjects(doc)).toEqual(wanted);
  });

  it('reports an update to a missing object', () => {
    expect(updateObject(new Y.Doc(), 'nope', { x: 1 })).toBe(false);
  });
});
