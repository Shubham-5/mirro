import { expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { UpdateWriter } from '../src/rooms/update-writer';

it('merges updates that arrive during a write and loses none', async () => {
  const saved: Uint8Array[] = [];
  const save = vi.fn(async (update: Uint8Array) => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    saved.push(update);
  });
  const writer = new UpdateWriter(save);
  const source = new Y.Doc();
  source.on('update', (update: Uint8Array) => void writer.add(update));

  for (let i = 0; i < 100; i++) source.getMap('m').set(`k${i}`, i);
  await writer.flush();

  const copy = new Y.Doc();
  for (const update of saved) Y.applyUpdate(copy, update);
  expect(copy.getMap('m').size).toBe(100);
  expect(save.mock.calls.length).toBeLessThan(5);
});
