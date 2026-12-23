import { createObject, deleteObjects, updateObject } from '@mirro/board-model';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createSession, openTab, request, startEnvironment, type Environment } from './environment';

let env: Environment;
beforeAll(async () => {
  env = await startEnvironment();
});
afterAll(() => env.stop());

const eventually = (check: () => void | Promise<void>) =>
  vi.waitFor(check, { timeout: 5000, interval: 20 });
const port = (index: number) => env.syncServers[index]!.port;

it('restores a version for everyone, and the restore can be taken back', async () => {
  const { boardId, tokens } = await createSession(env);
  const versions = `/api/boards/${boardId}/versions`;
  const tabs = [0, 1].map((i) => openTab(port(i), boardId, tokens.editor));
  const [tab] = tabs as [(typeof tabs)[0], (typeof tabs)[0]];
  await eventually(() => tabs.forEach((each) => expect(each.synced).toBe(true)));

  const kept = createObject(tab.doc, { type: 'sticky', x: 1, text: 'kept' });
  const deleted = createObject(tab.doc, { type: 'rect', text: 'deleted later' });
  const url = `/api/boards/${boardId}/objects`;
  await eventually(async () => {
    expect((await request(env, tokens.viewer, 'GET', url)).body.objects).toHaveLength(2);
  });
  const original = tab.objects();
  const saved = await request(env, tokens.editor, 'POST', versions, { name: 'Plan A' });
  expect(saved.status).toBe(201);

  updateObject(tab.doc, kept, { x: 500, text: 'kept and changed' });
  deleteObjects(tab.doc, [deleted]);
  createObject(tab.doc, { type: 'ellipse', text: 'added later' });
  const changed = tab.objects();
  await eventually(() => expect(tabs[1]!.objects()).toEqual(changed));

  const restore = await request(env, tokens.editor, 'POST', `${versions}/${saved.body.id}/restore`);
  expect(restore.status).toBe(200);
  await eventually(() => tabs.forEach((each) => expect(each.objects()).toEqual(original)));

  const { body } = await request(env, tokens.viewer, 'GET', versions);
  expect(body.versions[0]).toMatchObject({ name: 'Before restoring', objectCount: 2 });
  await request(env, tokens.editor, 'POST', `${versions}/${body.versions[0].id}/restore`);
  await eventually(() => tabs.forEach((each) => expect(each.objects()).toEqual(changed)));
  tabs.forEach((each) => each.close());
});

it('merges offline edits into a restored board', async () => {
  const { boardId, tokens } = await createSession(env);
  const versions = `/api/boards/${boardId}/versions`;
  const url = `/api/boards/${boardId}/objects`;
  const { body: object } = await request(env, tokens.owner, 'POST', url, { type: 'rect', x: 1 });
  const { body: version } = await request(env, tokens.owner, 'POST', versions, { name: 'Start' });
  await request(env, tokens.owner, 'PATCH', `${url}/${object.id}`, { x: 900 });

  const before = openTab(port(0), boardId, tokens.editor);
  await eventually(() => expect(before.objects()).toMatchObject([{ x: 900 }]));
  before.close();
  createObject(before.doc, { type: 'sticky', text: 'made offline' });
  await request(env, tokens.owner, 'POST', `${versions}/${version.id}/restore`);

  const after = openTab(port(1), boardId, tokens.editor, before.doc);
  await eventually(() => {
    expect(after.objects()).toHaveLength(2);
    expect(after.objects()).toContainEqual(expect.objectContaining({ id: object.id, x: 1 }));
  });
  after.close();
});

it('lets viewers look at history but not change it', async () => {
  const { boardId, tokens } = await createSession(env);
  const other = await createSession(env);
  const versions = `/api/boards/${boardId}/versions`;
  const { body } = await request(env, tokens.owner, 'POST', versions, { name: 'Mine' });

  for (const token of [tokens.viewer, tokens.commenter]) {
    expect((await request(env, token, 'GET', `${versions}/${body.id}`)).status).toBe(200);
    expect((await request(env, token, 'POST', versions, { name: 'No' })).status).toBe(403);
    expect((await request(env, token, 'POST', `${versions}/${body.id}/restore`)).status).toBe(403);
  }
  // A version id from one board must not work on another.
  const elsewhere = `/api/boards/${other.boardId}/versions/${body.id}`;
  expect((await request(env, other.tokens.owner, 'GET', elsewhere)).status).toBe(404);
  const restore = await request(env, other.tokens.owner, 'POST', `${elsewhere}/restore`);
  expect(restore).toMatchObject({ status: 404, body: { error: 'Version not found' } });
});

it('saves a version automatically when an edited board closes', async () => {
  const { boardId, tokens } = await createSession(env);
  const server = await env.startSync();
  const tab = openTab(server.port, boardId, tokens.editor);
  await eventually(() => expect(tab.synced).toBe(true));
  createObject(tab.doc, { type: 'sticky', text: 'hello' });
  const witness = openTab(server.port, boardId, tokens.viewer);
  await eventually(() => expect(witness.objects()).toHaveLength(1));
  [tab, witness].forEach((each) => each.close());
  await server.stop();

  const { body } = await request(env, tokens.viewer, 'GET', `/api/boards/${boardId}/versions`);
  expect(body.versions).toMatchObject([{ name: null, createdBy: null, objectCount: 1 }]);
});

it.each([
  ['a zero character', 'a\u0000b'],
  ['half an emoji', 'a\ud83d'],
])('saves and restores a board containing %s', async (_case, text) => {
  const { boardId, tokens } = await createSession(env);
  const board = `/api/boards/${boardId}`;
  await request(env, tokens.editor, 'POST', `${board}/objects`, { type: 'sticky', text });
  const saved = await request(env, tokens.editor, 'POST', `${board}/versions`, { name: 'Odd' });
  expect(saved.status).toBe(201);
  const url = `${board}/versions/${saved.body.id}/restore`;
  expect((await request(env, tokens.editor, 'POST', url)).status).toBe(200);
});
