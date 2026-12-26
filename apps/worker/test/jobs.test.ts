import { applyChanges, boundsOf, createObject, readObjects, type Rect } from '@mirro/board-model';
import type { BoardObject, CreateObjectInput } from '@mirro/contracts';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import type { AiModel } from '../src/ai/ai-model';
import { createFakeModel } from '../src/ai/fake-model';
import { prepareJob } from '../src/jobs';

const near = { x: 0, y: 0 };

function board(...objects: CreateObjectInput[]) {
  const doc = new Y.Doc();
  const ids = objects.map((object) => createObject(doc, object));
  return { doc, ids, objects: () => readObjects(doc) };
}

const answering = (answer: unknown): AiModel => ({
  ask: async ({ schema }) => schema.parse(answer),
});

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const isInside = (inner: Rect, outer: Rect) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h;

function expectNoOverlap(objects: BoardObject[]) {
  const rects = objects.map(boundsOf);
  rects.forEach((a, i) =>
    rects.slice(i + 1).forEach((b) => expect(overlaps(a, b), JSON.stringify([a, b])).toBe(false)),
  );
}

const notes = (count: number): CreateObjectInput[] =>
  Array.from({ length: count }, (_, i) => ({
    type: 'sticky' as const,
    x: i * 37,
    y: i * 11,
    text: `note ${i}`,
  }));

describe('grouping notes', () => {
  it('puts every note in exactly one theme, even when the AI gets ids wrong', async () => {
    const { doc, ids, objects } = board(...notes(5), { type: 'rect', x: 900, text: 'in the way' });
    const ai = answering({
      themes: [
        { label: 'A', noteIds: ['n1', 'n2', 'n2', 'n99'] },
        { label: 'B', noteIds: ['n2', 'n3'] },
        { label: 'Empty', noteIds: [] },
      ],
    });
    const draw = await prepareJob(ai, objects(), { kind: 'cluster', objectIds: ids.slice(0, 5) });
    applyChanges(doc, draw(objects()));

    const frames = objects().filter((object) => object.type === 'frame');
    const stickies = objects().filter((object) => object.type === 'sticky');
    expect(frames.map((frame) => frame.text).sort()).toEqual(['A', 'B', 'Other']);
    expectNoOverlap(stickies);
    expectNoOverlap([...frames, ...objects().filter((object) => object.type === 'rect')]);
    const sizes = frames.map(
      (frame) => stickies.filter((note) => isInside(boundsOf(note), boundsOf(frame))).length,
    );
    expect(sizes.sort()).toEqual([1, 2, 2]);
  });

  it('skips notes deleted while the AI was thinking', async () => {
    const { ids, objects } = board(...notes(4));
    const draw = await prepareJob(createFakeModel(), objects(), {
      kind: 'cluster',
      objectIds: ids,
    });
    const remaining = objects().filter((object) => object.id === ids[0]);
    const changes = draw(remaining);
    expect(changes.create).toHaveLength(1);
    expect(changes.update.map((update) => update.id)).toEqual([ids[0]]);
    expect(() => draw([])).toThrow('deleted in the meantime');
  });

  it('needs at least two notes with text', async () => {
    const { ids, objects } = board(
      { type: 'sticky', text: 'one' },
      { type: 'sticky' },
      { type: 'rect', text: 'not a note' },
    );
    const job = prepareJob(createFakeModel(), objects(), { kind: 'cluster', objectIds: ids });
    await expect(job).rejects.toThrow('at least two sticky notes');
  });
});

describe('drawing a diagram', () => {
  it('connects shapes, ignores invalid edges and survives loops', async () => {
    const { doc, objects } = board({ type: 'rect', text: 'already here' });
    const ai = answering({
      title: 'Flow',
      direction: 'down',
      nodes: ['a', 'b', 'c'].map((id) => ({ id, label: id, shape: 'rect' })),
      edges: [
        { from: 'a', to: 'b', label: 'yes' },
        { from: 'b', to: 'c', label: null },
        { from: 'c', to: 'a', label: null },
        { from: 'a', to: 'a', label: null },
        { from: 'a', to: 'nowhere', label: null },
      ],
    });
    const draw = await prepareJob(ai, objects(), { kind: 'diagram', prompt: 'loop', near });
    applyChanges(doc, draw(objects()));

    const shapes = objects().filter((object) => object.type === 'rect');
    const connectors = objects().filter((object) => object.type === 'connector');
    const frame = objects().find((object) => object.type === 'frame')!;
    expectNoOverlap(shapes);
    expect(overlaps(boundsOf(frame), boundsOf(shapes[0]!))).toBe(false);
    expect(shapes.slice(1).every((shape) => isInside(boundsOf(shape), boundsOf(frame)))).toBe(true);
    const textOf = (id: string | null) => objects().find((object) => object.id === id)!.text;
    const drawn = connectors.map(({ from, to, text }) => `${textOf(from)}>${textOf(to)} ${text}`);
    expect(drawn.sort()).toEqual(['a>b yes', 'b>c ', 'c>a ']);
  });

  it('explains when there is nothing to draw', async () => {
    const ai = answering({ title: '', direction: 'down', nodes: [], edges: [] });
    const job = prepareJob(ai, [], { kind: 'diagram', prompt: '?', near });
    await expect(job).rejects.toThrow('nothing to draw');
  });
});

describe('summarising', () => {
  it('draws the summary with one note for each action item', async () => {
    const { doc, objects } = board(...notes(2));
    const draw = await prepareJob(createFakeModel(), objects(), { kind: 'summary', near });
    applyChanges(doc, draw(objects()));
    const frame = objects().find((object) => object.type === 'frame')!;
    const inside = objects().filter(
      (object) => object.type !== 'frame' && isInside(boundsOf(object), boundsOf(frame)),
    );
    expectNoOverlap(inside);
    const texts = inside.map((object) => object.text);
    expect(texts).toContain('Action items');
    expect(texts).toContainEqual(expect.stringContaining('• First sample point'));
    expect(inside.filter((object) => object.type === 'sticky')).toHaveLength(1);
  });

  it('refuses an empty board', async () => {
    const job = prepareJob(createFakeModel(), [], { kind: 'summary', near });
    await expect(job).rejects.toThrow('no text');
  });
});

describe('critiquing a design', () => {
  const design: CreateObjectInput[] = [
    { type: 'rect', text: 'API' },
    { type: 'ellipse', text: 'Database' },
    { type: 'rect' },
  ];
  const comment = (target: string) => ({
    target,
    problem: 'Too slow.',
    suggestion: 'Add a cache.',
  });

  it('comments on parts and arrows, and ignores unknown ids', async () => {
    const { doc, ids, objects } = board(...design);
    const arrow = createObject(doc, { type: 'connector', from: ids[0], to: ids[1] });
    const ai = answering({ comments: [comment('p1'), comment('a1'), comment('p9')] });
    const draw = await prepareJob(ai, objects(), { kind: 'critique' });

    const text = 'Too slow.\n\nAdd a cache.';
    const targets = (list: { objectId: string }[] = []) => list.map((each) => each.objectId).sort();
    const result = draw(objects());
    expect(result).toMatchObject({ create: [], update: [], comments: [{ text }, { text }] });
    const named = objects().filter((object) => object.text !== '');
    expect(targets(result.comments)).toEqual([named[0]!.id, arrow].sort());

    // Deleted while the AI was thinking.
    doc.getMap('objects').delete(arrow);
    expect(targets(draw(objects()).comments)).toEqual([named[0]!.id]);
  });

  it('explains when there is no design or nothing to say', async () => {
    const { objects } = board(...design);
    const silent = answering({ comments: [] });
    await expect(prepareJob(silent, objects(), { kind: 'critique' })).rejects.toThrow('nothing');
    await expect(prepareJob(silent, [], { kind: 'critique' })).rejects.toThrow('at least two');
  });
});
