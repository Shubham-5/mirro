import { expect, test } from '@playwright/test';
import { createSession, openBoard, type Session } from './helpers';

const OBJECT_COUNT = 2000;

// Recording a trace slows the page down and would distort the numbers.
test.use({ trace: 'off' });

test('a 2,000-object board loads in under 2 seconds and pans smoothly', async ({
  browser,
  request,
  baseURL,
}) => {
  const session = await createSession(request);
  await fillBoard(new URL('/api', baseURL).href, session);

  const started = Date.now();
  const page = await openBoard(browser, session.board_id, session.editor_token);
  const loadTime = Date.now() - started;

  const frames = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')!;
    const times: number[] = [];
    let previous = await new Promise<number>(requestAnimationFrame);
    for (let i = 0; i < 120; i++) {
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaX: 8, deltaY: 4, cancelable: true }));
      const now = await new Promise<number>(requestAnimationFrame);
      times.push(now - previous);
      previous = now;
    }
    return times.sort((a, b) => a - b);
  });
  const median = frames[Math.floor(frames.length / 2)]!;
  const slowest = frames[Math.floor(frames.length * 0.95)]!;
  console.log(
    `load ${loadTime} ms, frame median ${median.toFixed(1)} ms, p95 ${slowest.toFixed(1)} ms`,
  );
  expect(loadTime).toBeLessThan(2000);
  expect(median).toBeLessThan(20);
});

async function fillBoard(apiUrl: string, session: Session) {
  let next = 0;
  const user = async () => {
    while (next < OBJECT_COUNT) {
      const n = next++;
      const response = await fetch(`${apiUrl}/boards/${session.board_id}/objects`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${session.editor_token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          type: n % 3 ? 'sticky' : 'rect',
          x: (n % 50) * 200,
          y: Math.floor(n / 50) * 200,
          w: 160,
          h: 160,
          text: `Note number ${n}`,
        }),
      });
      expect(response.status).toBe(201);
    }
  };
  await Promise.all(Array.from({ length: 40 }, user));
}
