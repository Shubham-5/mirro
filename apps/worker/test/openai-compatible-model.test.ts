import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createOpenAiCompatibleModel } from '../src/ai/openai-compatible-model';
import { JobError } from '../src/errors/job-error';

afterEach(() => vi.unstubAllGlobals());

const question = {
  kind: 'diagram' as const,
  instructions: 'Name a city',
  data: { country: 'India' },
  schema: z.object({ city: z.string() }),
};

const answer = (content: string, finish_reason = 'stop') =>
  Response.json({ choices: [{ finish_reason, message: { role: 'assistant', content } }] });
const problem = (status: number) =>
  Response.json({ message: 'no' }, { status, headers: { 'retry-after': '0' } });

function ask(...responses: Response[]) {
  const fetch = vi.fn();
  responses.forEach((response) => fetch.mockResolvedValueOnce(response));
  vi.stubGlobal('fetch', fetch);
  const ai = createOpenAiCompatibleModel({
    baseUrl: 'https://ai.test/v1',
    apiKey: 'key',
    model: 'm',
  });
  return { fetch, result: ai.ask(question) };
}

it('asks for an answer in the given shape and keeps user data out of the instructions', async () => {
  const { fetch, result } = ask(answer('{"city":"Pune"}'));
  await expect(result).resolves.toEqual({ city: 'Pune' });
  expect(fetch.mock.calls[0]![0]).toBe('https://ai.test/v1/chat/completions');
  const body = JSON.parse(fetch.mock.calls[0]![1].body);
  expect(body.messages).toEqual([
    { role: 'system', content: 'Name a city' },
    { role: 'user', content: '{"country":"India"}' },
  ]);
  expect(body.response_format.json_schema).toMatchObject({
    strict: true,
    schema: { required: ['city'], additionalProperties: false },
  });
});

it('tries again when the service is busy, but not forever', async () => {
  const recovered = ask(problem(503), problem(429), answer('{"city":"Pune"}'));
  await expect(recovered.result).resolves.toEqual({ city: 'Pune' });
  const busy = ask(problem(429), problem(429), problem(429));
  await expect(busy.result).rejects.toThrow(JobError);
  expect(busy.fetch).toHaveBeenCalledTimes(3);
});

it('does not repeat a refused request, and rejects unusable answers', async () => {
  const refused = ask(problem(401));
  await expect(refused.result).rejects.toThrow('answered 401');
  expect(refused.fetch).toHaveBeenCalledTimes(1);
  await expect(ask(problem(413)).result).rejects.toThrow('too much text');
  await expect(ask(answer('{"city":', 'length')).result).rejects.toThrow(JobError);
  await expect(ask(answer('{"town":"Pune"}')).result).rejects.toThrow(z.ZodError);
});
