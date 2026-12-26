import { createObject, updateObject } from '@mirro/board-model';
import type {
  AiJobStatus,
  AiJobSummary,
  CommentSummary,
  CreateAiJobInput,
  Role,
} from '@mirro/contracts';
import { findAiJob, insertAiJob } from '@mirro/db';
import { BoardEvent } from '@mirro/server-kit';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { failInterruptedJob, runAiJob } from '../../apps/worker/src/services/ai-job.service';
import { createSession, openTab, request, startEnvironment, type Environment } from './environment';

let env: Environment;
beforeAll(async () => {
  env = await startEnvironment();
});
afterAll(() => env.stop());
afterEach(() => vi.restoreAllMocks());

const eventually = (check: () => void | Promise<void>) =>
  vi.waitFor(check, { timeout: 5000, interval: 20 });

async function setUp() {
  const { boardId, tokens } = await createSession(env);
  const url = `/api/boards/${boardId}/ai-jobs`;
  const comments = `/api/boards/${boardId}/comments`;
  const tabs = env.syncServers.map(({ port }) => openTab(port, boardId, tokens.editor));
  const [tab] = tabs as [(typeof tabs)[0], ...typeof tabs];
  await eventually(() => tabs.forEach((each) => expect(each.synced).toBe(true)));
  const start = (role: Role, input: CreateAiJobInput) =>
    request(env, tokens[role], 'POST', url, input);
  const jobs = async (): Promise<AiJobSummary[]> =>
    (await request(env, tokens.viewer, 'GET', url)).body.jobs;
  const { body: editor } = await request(env, tokens.editor, 'GET', '/api/auth/me');
  return {
    boardId,
    userId: editor.id as string,
    tab,
    tabs,
    start,
    jobs,
    comments: async (): Promise<CommentSummary[]> =>
      (await request(env, tokens.viewer, 'GET', comments)).body.comments,
    reply: (objectId: string, text: string) =>
      request(env, tokens.commenter, 'POST', comments, { objectId, text }),
    undo: (role: Role, id: string) => request(env, tokens[role], 'POST', `${url}/${id}/undo`),
    async finish(id: string, status: AiJobStatus) {
      await eventually(async () => {
        expect((await jobs()).find((job) => job.id === id)).toMatchObject({ status });
      });
    },
    close: () => tabs.forEach((each) => each.close()),
  };
}

it('draws a result for everyone, which another editor can undo', async () => {
  const board = await setUp();
  const ids = [1, 2, 3].map((i) =>
    createObject(board.tab.doc, { type: 'sticky', x: i * 10, text: `idea ${i}` }),
  );
  const original = board.tab.objects();
  await eventually(() => expect(board.tabs[1]!.objects()).toEqual(original));

  const started = await board.start('editor', { kind: 'cluster', objectIds: ids });
  expect(started.status).toBe(202);
  await board.finish(started.body.id, 'done');
  await eventually(() =>
    board.tabs.forEach((tab) => {
      expect(tab.objects()).toHaveLength(5);
      expect(tab.objects().filter((object) => object.type === 'frame')).toHaveLength(2);
    }),
  );

  const undone = await Promise.all([
    board.undo('owner', started.body.id),
    board.undo('editor', started.body.id),
  ]);
  expect(undone.map((response) => response.status).sort()).toEqual([204, 409]);
  await eventually(() => board.tabs.forEach((tab) => expect(tab.objects()).toEqual(original)));
  board.close();
});

it('keeps edits made while the AI was thinking', async () => {
  const board = await setUp();
  const ids = [1, 2].map((i) => createObject(board.tab.doc, { type: 'sticky', text: `n${i}` }));
  await eventually(() => expect(board.tabs[1]!.objects()).toHaveLength(2));

  let answer = () => {};
  const thinking = new Promise<void>((resolve) => (answer = resolve));
  const { ask } = env.ai;
  vi.spyOn(env.ai, 'ask').mockImplementation(async (question) => {
    await thinking;
    return ask(question);
  });
  const { body } = await board.start('editor', { kind: 'cluster', objectIds: ids });
  await board.finish(body.id, 'thinking');
  updateObject(board.tab.doc, ids[0]!, { text: 'rewritten' });
  await eventually(() =>
    expect(board.tabs[1]!.objects().map((object) => object.text)).toContain('rewritten'),
  );
  answer();
  await board.finish(body.id, 'done');
  await eventually(() => {
    expect(board.tab.objects()).toHaveLength(4);
    expect(board.tab.objects().map((object) => object.text)).toContain('rewritten');
  });
  board.close();
});

it('reports progress and failures without leaking details', async () => {
  const board = await setUp();
  const { body: empty } = await board.start('editor', { kind: 'summary' });
  await board.finish(empty.id, 'failed');
  expect((await board.jobs())[0]!.error).toBe('There is no text on this board to summarise');

  vi.spyOn(env.ai, 'ask').mockRejectedValue(new Error('secret key sk-123 was rejected'));
  const { body: broken } = await board.start('editor', { kind: 'diagram', prompt: 'A to B' });
  await board.finish(broken.id, 'failed');
  expect((await board.jobs())[0]!.error).toBe('Something went wrong');
  expect((await board.undo('editor', broken.id)).status).toBe(409);
  await eventually(() => board.tabs.forEach((tab) => expect(tab.aiNews).toBeGreaterThan(3)));
  expect(board.tab.objects()).toEqual([]);
  board.close();
});

it('keeps a drawn result undoable when Redis or the worker fails around it', async () => {
  const board = await setUp();
  const publish = env.redis.publish.bind(env.redis);
  vi.spyOn(env.redis, 'publish').mockImplementation(((channel: string, message: string) =>
    channel === BoardEvent.AiJobsChanged
      ? Promise.reject(new Error('Redis is away'))
      : publish(channel, message)) as typeof publish);
  const id = await insertAiJob(env.db, {
    boardId: board.boardId,
    requestedBy: board.userId,
    input: { kind: 'diagram', prompt: 'A to B', near: { x: 0, y: 0 } },
  });
  await runAiJob(env, id);
  await failInterruptedJob(env, id);
  expect(await findAiJob(env.db, id)).toMatchObject({ status: 'done', error: null });

  vi.restoreAllMocks();
  expect((await board.undo('editor', id)).status).toBe(204);
  await eventually(() => expect(board.tab.objects()).toEqual([]));
  board.close();
});

it('lets only editors use the AI, and only so often', async () => {
  const board = await setUp();
  const other = await setUp();
  const diagram = { kind: 'diagram', prompt: 'A to B' } as const;
  for (const role of ['viewer', 'commenter'] as const) {
    expect((await board.start(role, diagram)).status).toBe(403);
  }
  const { body } = await board.start('editor', diagram);
  await board.finish(body.id, 'done');
  expect((await board.undo('commenter', body.id)).status).toBe(403);
  expect((await other.undo('owner', body.id)).status).toBe(409);
  await board.finish(body.id, 'done');

  const { status } = await board.start('editor', { kind: 'cluster', objectIds: ['just-one'] });
  expect(status).toBe(400);
  const answers = await Promise.all(
    Array.from({ length: 12 }, () => board.start('owner', { kind: 'summary' })),
  );
  expect(answers.filter((answer) => answer.status === 429)).toHaveLength(2);
  expect((await board.start('editor', diagram)).status).toBe(202);
  [board, other].forEach((each) => each.close());
});

it('leaves comments on a design, and undo removes only those', async () => {
  const board = await setUp();
  const { body: none } = await board.start('editor', { kind: 'critique' });
  await board.finish(none.id, 'failed');

  const [web, api] = ['Web app', 'API'].map((text) =>
    createObject(board.tab.doc, { type: 'rect', text }),
  );
  await eventually(() => expect(board.tabs[1]!.objects()).toHaveLength(2));
  const before = board.tabs.map((tab) => tab.commentNews);
  const { body } = await board.start('editor', { kind: 'critique' });
  await board.finish(body.id, 'done');

  const comments = await board.comments();
  expect(comments.map((comment) => comment.objectId).sort()).toEqual([web, api].sort());
  expect(comments[0]).toMatchObject({ fromAi: true, author: { id: board.userId } });
  expect((await board.jobs())[0]!.objectIds.sort()).toEqual([web, api].sort());
  expect(board.tab.objects()).toHaveLength(2);
  await eventually(() =>
    board.tabs.forEach((tab, i) => expect(tab.commentNews).toBeGreaterThan(before[i]!)),
  );

  await board.reply(web!, 'Good point');
  expect((await board.undo('owner', body.id)).status).toBe(204);
  expect(await board.comments()).toMatchObject([{ text: 'Good point', fromAi: false }]);
  board.close();
});
