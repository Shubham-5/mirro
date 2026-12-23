import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';

export type Session = {
  board_id: string;
  owner_token: string;
  editor_token: string;
  commenter_token: string;
  viewer_token: string;
};

export async function createSession(request: APIRequestContext): Promise<Session> {
  const response = await request.post('/api/eval/session');
  expect(response.ok()).toBe(true);
  return response.json();
}

/** Opens a board as one user, in a browser profile of its own. */
export async function openBoard(browser: Browser, boardId: string, token: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/board/${boardId}?token=${token}`);
  await expect(page.getByRole('status')).toHaveText('Live');
  await expect(page.locator('main')).toHaveAttribute('data-loaded', 'true');
  return page;
}

export const objectsIn = (page: Page) =>
  page.getByRole('list', { name: 'Board objects' }).getByRole('listitem');

/** Clicks the sticky tool, then the board, then types. */
export async function addSticky(page: Page, x: number, y: number, text: string) {
  await page.getByRole('button', { name: 'Sticky note' }).click();
  await page.mouse.click(x, y);
  await page.getByRole('textbox', { name: 'Edit text' }).fill(text);
  await page.keyboard.press('Escape');
}

export function api(request: APIRequestContext, session: Session, token = session.editor_token) {
  const url = `/api/boards/${session.board_id}/objects`;
  const headers = { authorization: `Bearer ${token}` };
  return {
    create: async (data: object): Promise<string> =>
      (await (await request.post(url, { headers, data })).json()).id,
    list: async (): Promise<Array<{ id: string; text: string; x: number; y: number }>> =>
      (await (await request.get(url, { headers })).json()).objects,
  };
}
