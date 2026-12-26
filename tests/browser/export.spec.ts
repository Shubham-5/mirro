import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { api, createSession, objectsIn, openBoard } from './helpers';

async function exportAs(page: Page, format: string): Promise<Buffer> {
  await page.getByRole('button', { name: 'Export' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: new RegExp(`^${format}`) }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`mirro-board.${format.toLowerCase()}`);
  return readFile(await file.path());
}

test('export the board as PNG, SVG and PDF', async ({ browser, request }) => {
  const session = await createSession(request);
  const objects = api(request, session);
  const text = '<script>alert("1 & 2")</script>\u0001';
  const from = await objects.create({ type: 'sticky', x: 0, y: 0, w: 400, h: 200, text });
  const to = await objects.create({ type: 'ellipse', x: 600, y: 0, text: 'End' });
  await objects.create({ type: 'connector', from, to, text: 'then' });
  await objects.create({ type: 'frame', x: -50, y: -50, w: 900, h: 400, text: 'All of it' });
  // Looking is enough to export.
  const page = await openBoard(browser, session.board_id, session.viewer_token);

  const png = await exportAs(page, 'PNG');
  // Width and height are stored at bytes 16 and 20. The frame, two margins and a title, twice.
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1960, 1012]);

  const svg = (await exportAs(page, 'SVG')).toString();
  const parsed = await page.evaluate((source) => {
    const document = new DOMParser().parseFromString(source, 'image/svg+xml');
    const texts = [...document.querySelectorAll('text')].map((element) => element.textContent);
    return {
      broken: document.querySelector('parsererror') !== null,
      scripts: document.querySelectorAll('script').length,
      texts,
    };
  }, svg);
  expect(parsed).toMatchObject({ broken: false, scripts: 0 });
  expect(parsed.texts).toEqual(expect.arrayContaining(['All of it', 'End', 'then']));

  const pdf = (await exportAs(page, 'PDF')).toString('latin1');
  expect(pdf).toMatch(/^%PDF-1\.4/);
  // Every entry in the table must point at the object it names.
  const table = pdf.slice(Number(/startxref\n(\d+)/.exec(pdf)![1]));
  const positions = [...table.matchAll(/(\d{10}) 00000 n/g)].map((match) => Number(match[1]));
  expect(positions).toHaveLength(5);
  positions.forEach((position, i) =>
    expect(pdf.slice(position).startsWith(`${i + 1} 0 obj`)).toBe(true),
  );
});

test('an empty board explains that there is nothing to export', async ({ browser, request }) => {
  const session = await createSession(request);
  const page = await openBoard(browser, session.board_id, session.owner_token);
  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('button', { name: /^PNG/ }).click();
  await expect(page.getByRole('alert')).toHaveText('There is nothing on this board to export yet');
});

test('a template appears for everyone and one undo removes it', async ({ browser, request }) => {
  const session = await createSession(request);
  const anna = await openBoard(browser, session.board_id, session.editor_token);
  const ben = await openBoard(browser, session.board_id, session.viewer_token);
  await expect(ben.getByRole('button', { name: 'Templates' })).toHaveCount(0);

  const add = async (name: RegExp) => {
    await anna.getByRole('button', { name: 'Templates' }).click();
    await anna.getByRole('button', { name }).click();
  };
  await add(/^Retrospective/);
  await expect(objectsIn(ben)).toHaveCount(21);
  await add(/^User journey/);
  await expect(objectsIn(ben)).toHaveCount(51);
  await anna.getByRole('button', { name: 'Undo' }).click();
  await expect(objectsIn(ben)).toHaveCount(21);
  await anna.getByRole('button', { name: 'Undo' }).click();
  await expect(objectsIn(ben)).toHaveCount(0);
});
