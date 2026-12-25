import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { JobError } from '../errors/job-error';
import type { AiModel } from './ai-model';

const DEFAULT_MODEL = 'claude-opus-5-6';
const TIMEOUT_MS = 90_000;
const MAX_TOKENS = 16_000;

export function createClaudeModel(apiKey: string, model = DEFAULT_MODEL): AiModel {
  // The client itself retries twice when the service is busy or the connection fails.
  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS });

  return {
    async ask({ instructions, data, schema }) {
      try {
        const response = await client.messages.parse({
          model,
          max_tokens: MAX_TOKENS,
          system: instructions,
          messages: [{ role: 'user', content: JSON.stringify(data) }],
          output_config: { effort: 'medium', format: zodOutputFormat(schema) },
        });
        if (response.stop_reason !== 'end_turn' || response.parsed_output === null) {
          throw new JobError('The AI could not answer this. Try again or change the request');
        }
        return response.parsed_output;
      } catch (error) {
        if (error instanceof Anthropic.RateLimitError) {
          throw new JobError('The AI is busy, please try again in a minute', { cause: error });
        }
        throw error;
      }
    },
  };
}
