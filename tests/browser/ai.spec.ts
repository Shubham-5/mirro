import { expect, test } from '@playwright/test';
import { api, createSession, objectsIn, openBoard } from './helpers';

/** Real answers take a while; sample ones (AI_PROVIDER=fake) are there at once. */
const AI_TIMEOUT = 40_000;

test('group notes with AI, see it on every screen, undo with Ctrl+Z', async ({
  browser,
  request,
}) => {
  test.setTimeout(90_000);
  const session = await createSession(request);
  const notes = ['Login is slow', 'Search is slow', 'Great support', 'Friendly team'];
  for (const [i, text] of notes.entries()) {
    await api(request, session).create({ type: 'sticky', x: i * 60, y: i * 30, text });
  }
  const before = await api(request, session).list();
  const editor = await openBoard(browser, session.board_id, session.editor_token);
  const viewer = await openBoard(browser, session.board_id, session.viewer_token);
  await expect(viewer.getByRole('button', { name: 'AI assistant' })).toHaveCount(0);

  await editor.keyboard.press('Control+a');
  await editor.getByRole('button', { name: 'Group with AI' }).click();
  await editor.getByRole('button', { name: 'Group selected notes into themes' }).click();
  const activity = editor.getByRole('list', { name: 'AI activity' });
  await expect(activity.getByText('Done')).toBeVisible({ timeout: AI_TIMEOUT });
  for (const page of [editor, viewer]) {
    await expect(objectsIn(page).filter({ hasText: /^frame: / })).not.toHaveCount(0);
  }

  await editor.keyboard.press('Control+z');
  await expect(activity.getByText('Undone')).toBeVisible();
  for (const page of [editor, viewer]) await expect(objectsIn(page)).toHaveCount(notes.length);
  expect(await api(request, session).list()).toEqual(before);
});

test('draw a diagram from text, and let another editor undo it', async ({ browser, request }) => {
  test.setTimeout(90_000);
  const session = await createSession(request);
  const editor = await openBoard(browser, session.board_id, session.editor_token);
  const owner = await openBoard(browser, session.board_id, session.owner_token);

  await editor.getByRole('button', { name: 'AI assistant' }).click();
  const prompt = 'A web app calls an API, which stores its data in a database';
  await editor.getByRole('textbox', { name: 'Describe a diagram' }).fill(prompt);
  await editor.getByRole('button', { name: 'Draw diagram' }).click();
  await expect(editor.getByRole('button', { name: 'Show', exact: true })).toBeVisible({
    timeout: AI_TIMEOUT,
  });
  await expect(objectsIn(owner).filter({ hasText: /^connector/ })).not.toHaveCount(0);

  await owner.getByRole('button', { name: 'AI assistant' }).click();
  const activity = owner.getByRole('list', { name: 'AI activity' });
  await activity.getByRole('button', { name: 'Undo' }).click();
  for (const page of [editor, owner]) await expect(objectsIn(page)).toHaveCount(0);
});

test('critique a design with comments, and undo it', async ({ browser, request }) => {
  test.setTimeout(90_000);
  const session = await createSession(request);
  const objects = api(request, session);
  const from = await objects.create({ type: 'rect', x: 0, y: 0, text: 'Web app' });
  const to = await objects.create({ type: 'rect', x: 400, y: 0, text: 'Single database' });
  await objects.create({ type: 'connector', from, to, text: 'SQL with root password' });
  const editor = await openBoard(browser, session.board_id, session.editor_token);
  const viewer = await openBoard(browser, session.board_id, session.viewer_token);

  await editor.getByRole('button', { name: 'AI assistant' }).click();
  await editor.getByRole('button', { name: 'Critique my system design' }).click();
  const badges = viewer.getByRole('button', { name: /^\d+ comments? on / });
  await expect(badges).not.toHaveCount(0, { timeout: AI_TIMEOUT });
  await badges.first().click();
  await expect(viewer.getByRole('complementary').getByText('AI critique').first()).toBeVisible();

  const activity = editor.getByRole('list', { name: 'AI activity' });
  await activity.getByRole('button', { name: 'Undo' }).click();
  await expect(badges).toHaveCount(0);
  await expect(objectsIn(viewer)).toHaveCount(3);
});
