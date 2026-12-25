import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import { JobError } from '../errors/job-error';
import type { AiModel } from './ai-model';

const TIMEOUT_MS = 90_000;
/** Free plans count this against a small limit per minute, so not more than we need. */
const MAX_TOKENS = 4_000;
const ATTEMPTS = 3;

const responseSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string(),
        message: z.object({ content: z.string().nullable() }),
      }),
    )
    .min(1),
});

type Options = { baseUrl: string; apiKey: string; model: string };

/** Many providers copied the interface of OpenAI, so this one adapter works for all of them. */
export function createOpenAiCompatibleModel({ baseUrl, apiKey, model }: Options): AiModel {
  const url = `${baseUrl}/chat/completions`;

  return {
    async ask({ kind, instructions, data, schema }) {
      const body = {
        model,
        max_tokens: MAX_TOKENS,
        messages: [
          { role: 'system', content: instructions },
          { role: 'user', content: JSON.stringify(data) },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: kind, strict: true, schema: z.toJSONSchema(schema) },
        },
      };
      const { choices } = responseSchema.parse(await post(url, apiKey, body));
      const { finish_reason, message } = choices[0]!;
      if (finish_reason !== 'stop' || message.content === null) {
        throw new JobError('The AI could not answer this. Try again or change the request');
      }
      return schema.parse(JSON.parse(message.content));
    },
  };
}

async function post(url: string, apiKey: string, body: unknown): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return response.json();

    const cause = new Error(`The AI service answered ${response.status}: ${await response.text()}`);
    if (response.status === 413) {
      throw new JobError('This is too much text for the AI at once', { cause });
    }
    const isBusy = response.status === 429 || response.status >= 500;
    if (!isBusy) throw cause;
    if (attempt === ATTEMPTS) {
      throw new JobError('The AI is busy, please try again in a minute', { cause });
    }
    const wait = Number(response.headers.get('retry-after') ?? 2 ** attempt);
    await sleep(Math.min(wait || 0, 20) * 1000);
  }
}
