import { expect, test } from '@playwright/test';
import { api, createSession, openBoard } from './helpers';

test('comment with a mention, get notified, reply and resolve', async ({ browser, request }) => {
  const session = await createSession(request);
  await api(request, session).create({ type: 'sticky', x: 0, y: 0, w: 200, h: 200, text: 'Plan' });
  const owner = await openBoard(browser, session.board_id, session.owner_token);
  const commenter = await openBoard(browser, session.board_id, session.commenter_token);

  // A single object is shown in the middle of the screen.
  const { width, height } = commenter.viewportSize()!;
  await commenter.mouse.click(width / 2, height / 2);
  await expect(commenter.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0);
  await commenter.getByRole('button', { name: 'Comment', exact: true }).click();
  const box = commenter.getByRole('textbox', { name: 'Write a comment' });
  await box.pressSequentially('Is this final, @own');
  await expect(commenter.getByRole('list', { name: 'People to mention' })).toHaveText('Eval owner');
  await box.press('Enter');
  await expect(box).toHaveValue('Is this final, @Eval owner ');
  await box.press('Enter');
  await expect(box).toHaveValue('');

  // The owner sees the badge and the notification without reloading.
  await expect(owner.getByRole('button', { name: '1 comment on Plan' })).toBeVisible();
  await owner.getByRole('button', { name: 'Notifications, 1 unread' }).click();
  await owner.getByRole('link', { name: /Eval commenter mentioned you on/ }).click();
  const panel = owner.getByRole('complementary', { name: 'Comments' });
  await expect(panel.locator('strong')).toHaveText('@Eval owner');
  await expect(owner.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
  await expect(owner).toHaveURL(new RegExp(`/board/${session.board_id}$`));

  await panel.getByRole('textbox', { name: 'Write a comment' }).fill('Yes');
  await panel.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(commenter.getByRole('button', { name: '2 comments on Plan' })).toBeVisible();
  await expect(commenter.getByRole('button', { name: 'Notifications, 1 unread' })).toBeVisible();

  await panel.getByRole('button', { name: 'Resolve' }).click();
  await expect(commenter.getByRole('button', { name: /comments? on Plan/ })).toHaveCount(0);
});

test('viewers can read comments but not write them', async ({ browser, request }) => {
  const session = await createSession(request);
  const id = await api(request, session).create({ type: 'rect', x: 0, y: 0, text: 'Box' });
  await request.post(`/api/boards/${session.board_id}/comments`, {
    headers: { authorization: `Bearer ${session.editor_token}` },
    data: { objectId: id, text: 'Read me' },
  });
  const page = await openBoard(browser, session.board_id, session.viewer_token);
  await page.getByRole('button', { name: '1 comment on Box' }).click();
  await expect(page.getByText('Read me')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Write a comment' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Resolve' })).toHaveCount(0);
});
