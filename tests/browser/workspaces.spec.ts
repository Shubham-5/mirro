import { expect, test, type Browser } from '@playwright/test';

async function register(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto('/');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('a-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: `${name}'s workspace` })).toBeVisible();
  return { page, email };
}

test('invite someone to a workspace, and remove them again', async ({ browser }) => {
  const [anna, ben] = await Promise.all([register(browser, 'Anna'), register(browser, 'Ben')]);
  await anna.page.getByRole('button', { name: 'Members' }).click();
  const dialog = anna.page.getByRole('dialog', { name: "Members of Anna's workspace" });

  await dialog.getByLabel('Email of the person to invite').fill('nobody@example.com');
  await dialog.getByRole('button', { name: 'Invite' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('User not found');

  await dialog.getByLabel('Email of the person to invite').fill(ben.email);
  await dialog.getByRole('button', { name: 'Invite' }).click();
  await expect(dialog.getByRole('listitem')).toHaveCount(2);
  await ben.page.reload();
  const shared = ben.page.getByRole('heading', { name: "Anna's workspace" });
  await expect(shared).toBeVisible();

  await dialog.getByRole('button', { name: 'Remove Ben' }).click();
  await expect(dialog.getByRole('listitem')).toHaveCount(1);
  await ben.page.reload();
  await expect(ben.page.getByRole('heading', { name: "Ben's workspace" })).toBeVisible();
  await expect(shared).toHaveCount(0);
});
