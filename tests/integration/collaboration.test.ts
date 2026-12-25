import { createObject, deleteObjects, updateObject } from '@mirro/board-model';
import { schema } from '@mirro/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createSession, openTab, request, startEnvironment, type Environment } from './environment';

let env: Environment;
beforeAll(async () => {
  env = await startEnvironment();
});
afterAll(() => env.stop());

const eventually = (check: () => void) => vi.waitFor(check, { timeout: 5000, interval: 20 });
const port = (index: number) => env.syncServers[index % 2]!.port;

describe('HTTP edits', () => {
  it('keeps every object when many users create at once, and shows them in open tabs', async () => {
    const { boardId, tokens } = await createSession(env);
    const tabs = [0, 1].map((i) => openTab(port(i), boardId, tokens.viewer));
    const url = `/api/boards/${boardId}/objects`;

    const responses = await Promise.all(
      Array.from({ length: 200 }, (_, i) =>
        request(env, i % 2 ? tokens.editor : tokens.owner, 'POST', url, {
          type: 'sticky',
          x: i,
          y: 0,
          w: 100,
          h: 100,
          text: `Note ${i}`,
        }),
      ),
    );
    expect(responses.every((response) => response.status === 201)).toBe(true);

    const { body } = await request(env, tokens.viewer, 'GET', url);
    expect(new Set(body.objects.map((object: { id: string }) => object.id))).toEqual(
      new Set(responses.map((response) => response.body.id)),
    );
    await eventually(() => tabs.forEach((tab) => expect(tab.objects()).toHaveLength(200)));
    tabs.forEach((tab) => tab.close());
  });

  it('updates and deletes objects', async () => {
    const { boardId, tokens } = await createSession(env);
    const url = `/api/boards/${boardId}/objects`;
    const { body } = await request(env, tokens.editor, 'POST', url, { type: 'rect', x: 1, y: 2 });
    const patched = await request(env, tokens.editor, 'PATCH', `${url}/${body.id}`, {
      x: 50,
      text: 'Moved',
    });
    expect(patched).toMatchObject({ status: 200, body: { x: 50, y: 2, text: 'Moved' } });
    expect((await request(env, tokens.editor, 'DELETE', `${url}/${body.id}`)).status).toBe(200);
    const again = await request(env, tokens.editor, 'PATCH', `${url}/${body.id}`, { x: 1 });
    expect(again.status).toBe(404);
  });
});

describe('opening a board', () => {
  it('loads a large board while others are editing it', async () => {
    const { boardId, tokens } = await createSession(env);
    const editor = openTab(port(0), boardId, tokens.editor);
    await eventually(() => expect(editor.synced).toBe(true));
    const add = (text: string) =>
      createObject(editor.doc, { type: 'sticky', x: 0, y: 0, w: 100, h: 100, text });
    editor.doc.transact(() => {
      for (let i = 0; i < 2000; i++) add(`Note ${i}`);
    });

    const newcomer = openTab(port(0), boardId, tokens.viewer);
    await eventually(() => {
      add('Added meanwhile');
      expect(newcomer.synced).toBe(true);
    });
    await eventually(() => expect(newcomer.objects()).toEqual(editor.objects()));
    [editor, newcomer].forEach((tab) => tab.close());
  });
});

describe('roles', () => {
  it('enforces roles on HTTP edits', async () => {
    const { boardId, tokens } = await createSession(env);
    const url = `/api/boards/${boardId}/objects`;
    const create = async (token: string) =>
      (await request(env, token, 'POST', url, { type: 'sticky', x: 0, y: 0 })).status;

    expect(await create(tokens.owner)).toBe(201);
    expect(await create(tokens.editor)).toBe(201);
    expect(await create(tokens.commenter)).toBe(403);
    expect(await create(tokens.viewer)).toBe(403);
    expect(await create('not-a-token')).toBe(401);
    const stranger = await createSession(env);
    expect(await create(stranger.tokens.owner)).toBe(404);
    expect((await request(env, tokens.owner, 'GET', '/api/boards/nonsense')).status).toBe(404);
    const invalid = await request(env, tokens.editor, 'POST', url, { type: 'blob' });
    expect(invalid.status).toBe(400);
  });

  it('ignores edits a viewer or commenter forces through the socket', async () => {
    const { boardId, tokens } = await createSession(env);
    const cheats = [tokens.viewer, tokens.commenter].map((t) => openTab(port(0), boardId, t));
    const editor = openTab(port(0), boardId, tokens.editor);
    await eventually(() => [...cheats, editor].forEach((tab) => expect(tab.synced).toBe(true)));

    cheats.forEach((tab) => createObject(tab.doc, { type: 'sticky', text: 'cheat' }));
    createObject(editor.doc, { type: 'sticky', text: 'honest' });

    await eventually(() => expect(cheats[0]!.objects()).toHaveLength(2));
    const { body } = await request(env, tokens.owner, 'GET', `/api/boards/${boardId}/objects`);
    expect(body.objects.map((object: { text: string }) => object.text)).toEqual(['honest']);
    [...cheats, editor].forEach((tab) => tab.close());
  });

  it('refuses sockets without access and applies role changes immediately', async () => {
    const { boardId, tokens } = await createSession(env);
    const stranger = await createSession(env);
    const outsider = openTab(port(0), boardId, stranger.tokens.owner);
    const nobody = openTab(port(0), boardId, 'not-a-token');
    await eventually(() => {
      expect(outsider.status).toBe('denied');
      expect(nobody.status).toBe('denied');
    });

    const viewer = openTab(port(1), boardId, tokens.viewer);
    await eventually(() => expect(viewer.role).toBe('viewer'));
    const me = await request(env, tokens.viewer, 'GET', '/api/auth/me');
    await request(env, tokens.owner, 'PUT', `/api/boards/${boardId}/members`, {
      email: me.body.email,
      role: 'editor',
    });
    await eventually(() => expect(viewer.role).toBe('editor'));
    const members = `/api/boards/${boardId}/members/${me.body.id}`;
    await request(env, tokens.owner, 'DELETE', members);
    await eventually(() => expect(viewer.status).toBe('denied'));
    [outsider, nobody, viewer].forEach((tab) => tab.close());
  });

  it('gives access through a share link without ever lowering a role', async () => {
    const { boardId, tokens } = await createSession(env);
    const guest = await createSession(env);
    const links = `/api/boards/${boardId}/share-links`;
    expect((await request(env, tokens.editor, 'POST', links, { role: 'viewer' })).status).toBe(403);
    const link = await request(env, tokens.owner, 'POST', links, { role: 'commenter' });
    const accept = `/api/share/${link.body.token}/accept`;

    expect((await request(env, guest.tokens.owner, 'POST', accept)).body.role).toBe('commenter');
    expect((await request(env, tokens.owner, 'POST', accept)).body.role).toBe('owner');
    await request(env, tokens.owner, 'DELETE', `${links}/${link.body.id}`);
    expect((await request(env, guest.tokens.editor, 'POST', accept)).status).toBe(404);
  });
});

describe('realtime', () => {
  it('loses nothing when 12 tabs on two servers edit at once', async () => {
    const { boardId, tokens } = await createSession(env);
    const tabs = Array.from({ length: 12 }, (_, i) => openTab(port(i), boardId, tokens.editor));
    await eventually(() => tabs.forEach((tab) => expect(tab.synced).toBe(true)));

    await Promise.all(
      tabs.map(async (tab, t) => {
        for (let i = 0; i < 25; i++) {
          const id = createObject(tab.doc, { type: 'sticky', x: i, text: `${t}-${i}` });
          await new Promise((resolve) => setTimeout(resolve, 2));
          updateObject(tab.doc, id, { y: 7 });
        }
      }),
    );

    // Wait for the contents, not just the count: the last edits may still be on their way.
    await eventually(() => {
      const expected = tabs[0]!.objects();
      expect(expected).toHaveLength(300);
      expect(expected.filter((object) => object.y !== 7)).toEqual([]);
      tabs.forEach((tab) => expect(tab.objects()).toEqual(expected));
    });
    tabs.forEach((tab) => tab.close());
  });

  it('shows people on the other server, and removes them when they leave', async () => {
    const { boardId, tokens } = await createSession(env);
    const anna = openTab(port(0), boardId, tokens.owner);
    anna.awareness.setLocalState({ name: 'Anna' });
    await eventually(() => expect(anna.synced).toBe(true));
    // Ben arrives later on a server that has never heard of Anna.
    const ben = openTab(port(1), boardId, tokens.editor);
    const names = () => [...ben.awareness.getStates().values()].map((state) => state.name);
    await eventually(() => expect(names()).toContain('Anna'));
    anna.close();
    await eventually(() => expect(names()).not.toContain('Anna'));
    ben.close();
  });

  it('merges offline edits with what happened meanwhile', async () => {
    const { boardId, tokens } = await createSession(env);
    const online = openTab(port(0), boardId, tokens.owner);
    const before = openTab(port(1), boardId, tokens.editor);
    const shared = createObject(online.doc, { type: 'sticky', text: 'shared' });
    const doomed = createObject(online.doc, { type: 'sticky', text: 'doomed' });
    await eventually(() => expect(before.objects()).toHaveLength(2));

    before.close();
    createObject(before.doc, { type: 'rect', text: 'made offline' });
    updateObject(before.doc, shared, { x: 111 });
    deleteObjects(before.doc, [doomed]);
    updateObject(online.doc, shared, { color: '#00ff00' });
    createObject(online.doc, { type: 'rect', text: 'made online' });

    const after = openTab(port(1), boardId, tokens.editor, before.doc);
    await eventually(() => {
      expect(online.objects()).toHaveLength(3);
      expect(after.objects()).toEqual(online.objects());
    });
    expect(online.objects().find((object) => object.id === shared)).toMatchObject({
      x: 111,
      color: '#00ff00',
    });
    [online, after].forEach((tab) => tab.close());
  });
});

describe('persistence', () => {
  it('survives a server restart and compacts what it saved', async () => {
    const { boardId, tokens } = await createSession(env);
    const first = await env.startSync();
    const writer = openTab(first.port, boardId, tokens.editor);
    await eventually(() => expect(writer.synced).toBe(true));
    for (let i = 0; i < 50; i++) createObject(writer.doc, { type: 'sticky', x: i });
    await eventually(() => expect(writer.objects()).toHaveLength(50));
    // Messages on one socket arrive in order, so once this is visible everything before it is too.
    const witness = openTab(first.port, boardId, tokens.viewer);
    await eventually(() => expect(witness.objects()).toHaveLength(50));
    [writer, witness].forEach((tab) => tab.close());
    await first.stop();

    const { boardUpdates, boardSnapshots } = schema;
    const updates = await env.db
      .select()
      .from(boardUpdates)
      .where(eq(boardUpdates.boardId, boardId));
    const snapshots = await env.db
      .select()
      .from(boardSnapshots)
      .where(eq(boardSnapshots.boardId, boardId));
    expect(updates).toHaveLength(0);
    expect(snapshots).toHaveLength(1);

    const reader = openTab(port(0), boardId, tokens.viewer);
    await eventually(() => expect(reader.objects()).toHaveLength(50));
    reader.close();
  });
});
