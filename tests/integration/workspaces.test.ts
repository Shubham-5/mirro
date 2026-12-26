import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createSession, openTab, request, startEnvironment, type Environment } from './environment';

let env: Environment;
beforeAll(async () => {
  env = await startEnvironment();
});
afterAll(() => env.stop());

const eventually = (check: () => void) => vi.waitFor(check, { timeout: 5000, interval: 20 });

/** The owner's workspace with its board, and a person who has no access to it yet. */
async function startWorkspace() {
  const { boardId, tokens } = await createSession(env);
  const guest = (await createSession(env)).tokens.owner;
  const { body } = await request(env, tokens.owner, 'GET', '/api/workspaces');
  const profileOf = async (token: string) =>
    (await request(env, token, 'GET', '/api/auth/me')).body as { id: string; email: string };
  return {
    boardId,
    tokens,
    guest,
    owner: await profileOf(tokens.owner),
    guestProfile: await profileOf(guest),
    members: `/api/workspaces/${body.workspaces[0].id}/members`,
    boards: `/api/workspaces/${body.workspaces[0].id}/boards`,
  };
}

it('gives members their role on every board, and takes it away at once', async () => {
  const { boardId, tokens, guest, guestProfile, members, boards } = await startWorkspace();
  const second = await request(env, tokens.owner, 'POST', boards, { title: 'Second' });
  const roleOn = async (id: string) =>
    (await request(env, guest, 'GET', `/api/boards/${id}`)).body.role;
  expect(await roleOn(boardId)).toBeUndefined();

  const { email } = guestProfile;
  await request(env, tokens.owner, 'PUT', members, { email, role: 'viewer' });
  expect(await roleOn(boardId)).toBe('viewer');
  expect(await roleOn(second.body.id)).toBe('viewer');
  expect((await request(env, guest, 'POST', boards, { title: 'No' })).status).toBe(403);

  const tab = openTab(env.syncServers[1]!.port, boardId, guest);
  await eventually(() => expect(tab.role).toBe('viewer'));
  await request(env, tokens.owner, 'PUT', members, { email, role: 'editor' });
  await eventually(() => expect(tab.role).toBe('editor'));
  await request(env, tokens.owner, 'DELETE', `${members}/${guestProfile.id}`);
  await eventually(() => expect(tab.status).toBe('denied'));
  tab.close();
});

it('lets only owners see and change members', async () => {
  const { tokens, guest, guestProfile, members } = await startWorkspace();
  const { email } = guestProfile;
  expect((await request(env, guest, 'GET', members)).status).toBe(404);
  expect((await request(env, guest, 'PUT', members, { email, role: 'owner' })).status).toBe(404);

  await request(env, tokens.owner, 'PUT', members, { email, role: 'editor' });
  expect((await request(env, guest, 'GET', members)).status).toBe(403);
  expect((await request(env, guest, 'PUT', members, { email, role: 'owner' })).status).toBe(403);
  const unknown = { email: 'nobody@example.com', role: 'editor' };
  expect((await request(env, tokens.owner, 'PUT', members, unknown)).status).toBe(404);
});

it('always keeps an owner, even when two owners remove each other at once', async () => {
  const { tokens, guest, owner, guestProfile, members } = await startWorkspace();
  const alone = await request(env, tokens.owner, 'DELETE', `${members}/${owner.id}`);
  expect(alone.status).toBe(409);
  const { email } = owner;
  const demoted = await request(env, tokens.owner, 'PUT', members, { email, role: 'viewer' });
  expect(demoted.status).toBe(409);

  const invitation = { email: guestProfile.email, role: 'owner' };
  await request(env, tokens.owner, 'PUT', members, invitation);
  const results = await Promise.all([
    request(env, tokens.owner, 'DELETE', `${members}/${guestProfile.id}`),
    request(env, guest, 'DELETE', `${members}/${owner.id}`),
  ]);
  // The slower one is no longer a member by the time it is their turn.
  expect(results.map((result) => result.status).sort()).toEqual([204, 404]);
});
