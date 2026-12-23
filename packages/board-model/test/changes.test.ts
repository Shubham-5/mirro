import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  applyChanges,
  createObject,
  deleteObjects,
  readObjects,
  undoChanges,
  updateObject,
} from '../src';

function setUp() {
  const doc = new Y.Doc();
  const note = createObject(doc, { type: 'sticky', x: 1, y: 2, text: 'note' });
  const before = readObjects(doc);
  const applied = applyChanges(doc, {
    create: [{ id: 'frame', type: 'frame', text: 'Theme' }],
    update: [
      { id: note, patch: { x: 100, y: 200 } },
      { id: 'deleted-meanwhile', patch: { x: 5 } },
    ],
  });
  const find = (id: string) => readObjects(doc).find((object) => object.id === id);
  return { doc, note, before, applied, find };
}

describe('undoing prepared changes', () => {
  it('returns the board to what it was', () => {
    const { doc, note, before, applied, find } = setUp();
    expect(find(note)).toMatchObject({ x: 100, y: 200 });
    expect(find('frame')).toMatchObject({ type: 'frame', text: 'Theme' });
    undoChanges(doc, applied);
    expect(readObjects(doc)).toEqual(before);
  });

  it('keeps what people changed afterwards', () => {
    const { doc, note, applied, find } = setUp();
    updateObject(doc, note, { x: 777, text: 'note, edited' });
    updateObject(doc, 'frame', { text: 'Better name' });
    undoChanges(doc, applied);
    expect(find(note)).toMatchObject({ x: 777, y: 2, text: 'note, edited' });
    expect(find('frame')).toMatchObject({ text: 'Better name' });
  });

  it('removes created objects that were only moved, and does not bring deleted ones back', () => {
    const { doc, note, applied } = setUp();
    updateObject(doc, 'frame', { x: 50 });
    deleteObjects(doc, [note]);
    undoChanges(doc, applied);
    expect(readObjects(doc)).toEqual([]);
  });

  it('is one update, so everyone sees all of it at once', () => {
    const { doc, applied } = setUp();
    let updates = 0;
    doc.on('update', () => updates++);
    undoChanges(doc, applied);
    expect(updates).toBe(1);
  });
});
