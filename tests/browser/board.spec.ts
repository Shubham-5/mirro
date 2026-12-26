import { expect, test } from '@playwright/test';
import { addSticky, api, createSession, objectsIn, openBoard } from './helpers';

test('a new user can register, make a board, and find their work after a reload', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Name').fill('Test Person');
  await page.getByLabel('Email').fill(`e2e-${crypto.randomUUID()}@example.com`);
  await page.getByLabel('Password').fill('a-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'New board' }).click();

  await expect(page.getByRole('status')).toHaveText('Live');
  await addSticky(page, 400, 300, 'Remember me');
  await expect(objectsIn(page)).toHaveText(['sticky: Remember me']);
  await page.reload();
  await expect(objectsIn(page)).toHaveText(['sticky: Remember me']);
});

test('six browsers add notes at once and nobody loses any', async ({ browser, request }) => {
  const session = await createSession(request);
  const pages = await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      openBoard(browser, session.board_id, i ? session.editor_token : session.owner_token),
    ),
  );
  await Promise.all(
    pages.map(async (page, p) => {
      for (let i = 0; i < 4; i++) await addSticky(page, 200 + i * 220, 250, `P${p} N${i}`);
    }),
  );
  const expected = pages.flatMap((_, p) => [0, 1, 2, 3].map((i) => `sticky: P${p} N${i}`)).sort();
  for (const page of pages) {
    // Wait for the contents, not just the count: the last edits may still be on their way.
    await expect
      .poll(async () => (await objectsIn(page).allTextContents()).sort())
      .toEqual(expected);
  }
  const stored = await api(request, session).list();
  expect(stored.map((object) => `sticky: ${object.text}`).sort()).toEqual(expected);
});

test('the profile loads once, because loading it again would reopen the board', async ({
  browser,
  request,
}) => {
  const session = await createSession(request);
  const context = await browser.newContext();
  const page = await context.newPage();
  let loads = 0;
  page.on('request', (sent) => {
    if (sent.url().endsWith('/api/auth/me')) loads++;
  });
  await page.goto(`/board/${session.board_id}?token=${session.editor_token}`);
  await expect(page.locator('main')).toHaveAttribute('data-loaded', 'true');
  expect(loads).toBe(1);
});

test('the board connects while the profile is still loading', async ({ browser, request }) => {
  const session = await createSession(request);
  const page = await (await browser.newContext()).newPage();
  let sendProfile = () => {};
  const connected = new Promise<void>((resolve) => (sendProfile = resolve));
  await page.route('**/api/auth/me', async (route) => {
    await connected;
    await route.continue();
  });
  const connecting = page.waitForEvent('websocket', (socket) => socket.url().includes('/sync/'));
  await page.goto(`/board/${session.board_id}?token=${session.editor_token}`);
  await connecting;
  sendProfile();
  await expect(page.locator('main')).toHaveAttribute('data-loaded', 'true');
});

test('objects created over HTTP appear live', async ({ browser, request }) => {
  const session = await createSession(request);
  const page = await openBoard(browser, session.board_id, session.viewer_token);
  await api(request, session).create({ type: 'rect', x: 0, y: 0, w: 100, h: 80, text: 'From API' });
  await expect(objectsIn(page)).toHaveText(['rect: From API']);
});

test('offline edits merge with edits made meanwhile', async ({ browser, request }) => {
  const session = await createSession(request);
  const page = await openBoard(browser, session.board_id, session.editor_token);
  const other = await openBoard(browser, session.board_id, session.owner_token);

  await page.context().setOffline(true);
  await expect(page.getByRole('status')).toContainText('Offline');
  await addSticky(page, 400, 300, 'Written offline');
  await addSticky(other, 700, 300, 'Written online');
  await expect(objectsIn(page)).toHaveCount(1);

  await page.context().setOffline(false);
  for (const each of [page, other]) {
    await expect(objectsIn(each)).toHaveCount(2, { timeout: 15_000 });
  }
});

test('undo takes back only your own edits', async ({ browser, request }) => {
  const session = await createSession(request);
  const anna = await openBoard(browser, session.board_id, session.owner_token);
  const ben = await openBoard(browser, session.board_id, session.editor_token);
  await addSticky(anna, 300, 300, 'Anna');
  await addSticky(ben, 700, 300, 'Ben');
  await expect(objectsIn(anna)).toHaveCount(2);

  const undo = anna.getByRole('button', { name: 'Undo' });
  while (await undo.isEnabled()) await undo.click();
  for (const page of [anna, ben]) await expect(objectsIn(page)).toHaveText(['sticky: Ben']);

  const redo = anna.getByRole('button', { name: 'Redo' });
  while (await redo.isEnabled()) await redo.click();
  await expect(objectsIn(ben)).toHaveCount(2);
});

test('select, move, resize and connect', async ({ browser, request }) => {
  const session = await createSession(request);
  const objects = api(request, session);
  const page = await openBoard(browser, session.board_id, session.editor_token);
  await addSticky(page, 300, 300, 'A');
  await addSticky(page, 700, 300, 'B');

  const find = async (text: string) => (await objects.list()).find((o) => o.text === text)!;
  const before = await find('A');
  await page.mouse.move(300, 300);
  await page.mouse.down();
  await page.mouse.move(350, 420, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await find('A')).y).toBeCloseTo(before.y + 120, 0);

  // The bottom-right handle of the 180 x 180 note.
  await page.mouse.move(440, 510);
  await page.mouse.down();
  await page.mouse.move(490, 540, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => await find('A')).toMatchObject({ w: 230, h: 210 });

  await page.getByRole('button', { name: 'Connector' }).click();
  await page.mouse.move(350, 420);
  await page.mouse.down();
  await page.mouse.move(700, 300, { steps: 5 });
  await page.mouse.up();
  const [a, b] = [await find('A'), await find('B')];
  await expect
    .poll(async () => await objects.list())
    .toContainEqual(expect.objectContaining({ type: 'connector', from: a.id, to: b.id }));
});

test('shows other people and their cursors', async ({ browser, request }) => {
  const session = await createSession(request);
  const anna = await openBoard(browser, session.board_id, session.owner_token);
  const ben = await openBoard(browser, session.board_id, session.editor_token);
  await ben.mouse.move(500, 400);
  await ben.mouse.move(520, 420);
  await expect(anna.getByTestId('remote-cursor')).toContainText('Eval editor');
  await expect(anna.getByRole('list', { name: 'People on this board' })).toContainText('EV');
  await ben.context().close();
  await expect(anna.getByTestId('remote-cursor')).toHaveCount(0);
});

test('viewers can look but not edit', async ({ browser, request }) => {
  const session = await createSession(request);
  await api(request, session).create({ type: 'sticky', x: 0, y: 0, text: 'Look' });
  const page = await openBoard(browser, session.board_id, session.viewer_token);
  await expect(page.getByRole('button', { name: 'Sticky note' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Share' })).toHaveCount(0);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await expect(objectsIn(page)).toHaveText(['sticky: Look']);
});
