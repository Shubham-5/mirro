import { expect, test } from '@playwright/test';
import { addSticky, createSession, objectsIn, openBoard } from './helpers';

test('save a version, change the board, restore it for everyone', async ({ browser, request }) => {
  const session = await createSession(request);
  const page = await openBoard(browser, session.board_id, session.editor_token);
  const other = await openBoard(browser, session.board_id, session.viewer_token);
  await addSticky(page, 400, 300, 'First idea');
  await expect(objectsIn(other)).toHaveText(['sticky: First idea']);

  await page.getByRole('button', { name: 'Version history' }).click();
  await page.getByLabel('Version name').fill('After brainstorm');
  await page.getByRole('button', { name: 'Save version' }).click();
  const versions = page.getByRole('list', { name: 'Versions' });
  await expect(versions).toContainText('After brainstorm');
  await page.getByRole('button', { name: 'Close' }).click();

  await addSticky(page, 700, 300, 'Second idea');
  await expect(objectsIn(other)).toHaveCount(2);

  await page.getByRole('button', { name: 'Version history' }).click();
  await versions.getByRole('button', { name: /After brainstorm/ }).click();
  await expect(page.getByRole('img', { name: 'Preview with 1 objects' })).toBeVisible();
  await page.getByRole('button', { name: 'Restore' }).click();
  for (const each of [page, other])
    await expect(objectsIn(each)).toHaveText(['sticky: First idea']);

  await other.getByRole('button', { name: 'Version history' }).click();
  await expect(other.getByRole('list', { name: 'Versions' })).toContainText('Before restoring');
  await expect(other.getByRole('button', { name: 'Restore' })).toHaveCount(0);
});
