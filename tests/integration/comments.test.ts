import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Role } from '@mirro/contracts';
import {
  createSession,
  openTab,
  request,
  startEnvironment,
  type Environment,
  type Session,
} from './environment';

let env: Environment;
beforeAll(async () => {
  env = await startEnvironment();
});
afterAll(() => env.stop());

const eventually = (check: () => void | Promise<void>) =>
  vi.waitFor(check, { timeout: 5000, interval: 20 });

/** Shortcuts for calling the API on one board as one of its four users. */
async function setUp(session?: Session) {
  const { boardId, tokens } = session ?? (await createSession(env));
  const url = `/api/boards/${boardId}`;
  const { body } = await request(env, tokens.viewer, 'GET', `${url}/people`);
  const people: Array<{ id: string; name: string }> = body.people;
  return {
    boardId,
    tokens,
    url,
    people,
    idOf: (role: Role) => people.find((person) => person.name === `Eval ${role}`)!.id,
    comment: (role: Role, text: string, mentions: string[] = [], objectId = 'note-1') =>
      request(env, tokens[role], 'POST', `${url}/comments`, { objectId, text, mentions }),
    comments: async () =>
      (await request(env, tokens.viewer, 'GET', `${url}/comments`)).body.comments,
    notifications: async (role: Role) =>
      (await request(env, tokens[role], 'GET', '/api/notifications')).body.notifications,
  };
}

it('notifies mentioned people and earlier participants once each, never the author', async () => {
  const board = await setUp();
  const { idOf } = board;
  expect((await board.comment('commenter', 'First')).status).toBe(201);
  const mentions = [idOf('viewer'), idOf('viewer'), idOf('editor')];
  await board.comment('editor', '@Eval viewer look', mentions);
  await board.comment('owner', 'Agreed @Eval commenter', [idOf('commenter')]);

  expect(await board.notifications('viewer')).toMatchObject([
    {
      kind: 'mention',
      text: '@Eval viewer look',
      authorName: 'Eval editor',
      boardTitle: 'Evaluation board',
      objectId: 'note-1',
      read: false,
    },
  ]);
  expect(await board.notifications('commenter')).toMatchObject([
    { kind: 'mention', authorName: 'Eval owner' },
    { kind: 'reply', authorName: 'Eval editor' },
  ]);
  expect(await board.notifications('editor')).toMatchObject([{ kind: 'reply' }]);
  expect(await board.notifications('owner')).toEqual([]);
});

it('marks only your own notifications as read', async () => {
  const board = await setUp();
  await board.comment('owner', 'Hi', [board.idOf('viewer')]);
  const [{ id }] = await board.notifications('viewer');
  const read = (role: Role) =>
    request(env, board.tokens[role], 'POST', '/api/notifications/read', { ids: [id] });

  expect((await read('editor')).status).toBe(204);
  expect(await board.notifications('viewer')).toMatchObject([{ read: false }]);
  await read('viewer');
  expect(await board.notifications('viewer')).toMatchObject([{ read: true }]);
});

it('enforces roles', async () => {
  const board = await setUp();
  const { tokens, url } = board;
  // Email addresses are for owners only.
  expect((await request(env, tokens.editor, 'GET', `${url}/members`)).status).toBe(403);
  expect((await request(env, tokens.owner, 'GET', `${url}/members`)).status).toBe(200);
  expect((await board.comment('viewer', 'No')).status).toBe(403);
  const { body: byEditor } = await board.comment('editor', 'Mine');
  const { body: byCommenter } = await board.comment('commenter', 'Also mine');

  const remove = async (role: Role, id: string) =>
    (await request(env, tokens[role], 'DELETE', `${url}/comments/${id}`)).status;
  expect(await remove('commenter', byEditor.id)).toBe(403);
  expect(await remove('commenter', byCommenter.id)).toBe(204);
  expect(await remove('owner', byEditor.id)).toBe(204);
  expect(await remove('owner', byEditor.id)).toBe(404);

  const resolve = `${url}/comments/resolve`;
  const body = { objectId: 'note-1' };
  expect((await request(env, tokens.viewer, 'POST', resolve, body)).status).toBe(403);
});

it('keeps boards apart', async () => {
  const board = await setUp();
  const other = await setUp();
  const { body } = await board.comment('owner', 'Private', [other.idOf('owner')]);
  expect(await other.notifications('owner')).toEqual([]);
  expect((await request(env, other.tokens.owner, 'GET', `${board.url}/comments`)).status).toBe(404);
  const elsewhere = `${other.url}/comments/${body.id}`;
  expect((await request(env, other.tokens.owner, 'DELETE', elsewhere)).status).toBe(404);

  // Losing access also hides what was sent before.
  await board.comment('owner', 'Hi', [board.idOf('viewer')]);
  expect(await board.notifications('viewer')).toHaveLength(1);
  const member = `${board.url}/members/${board.idOf('viewer')}`;
  await request(env, board.tokens.owner, 'DELETE', member);
  expect(await board.notifications('viewer')).toEqual([]);
});

it('resolves the conversation on one object only', async () => {
  const board = await setUp();
  await board.comment('editor', 'One');
  await board.comment('editor', 'Two', [], 'note-2');
  const body = { objectId: 'note-1' };
  await request(env, board.tokens.commenter, 'POST', `${board.url}/comments/resolve`, body);
  expect(await board.comments()).toMatchObject([{ text: 'Two' }]);
});

it('tells browsers on every sync server that comments changed', async () => {
  const board = await setUp();
  const tabs = env.syncServers.map(({ port }) => openTab(port, board.boardId, board.tokens.viewer));
  await eventually(() => tabs.forEach((tab) => expect(tab.synced).toBe(true)));
  await board.comment('commenter', 'News');
  await eventually(() => tabs.forEach((tab) => expect(tab.commentNews).toBe(1)));
  tabs.forEach((tab) => tab.close());
});

it('rejects empty, oversized and unstorable text', async () => {
  const board = await setUp();
  for (const text of ['   ', 'x'.repeat(2001), 'a\0b']) {
    expect((await board.comment('editor', text)).status).toBe(400);
  }
  expect((await board.comment('editor', 'half an emoji \ud83d')).status).toBe(201);
});
