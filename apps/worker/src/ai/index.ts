import type { WorkerConfig } from '../config';
import type { AiModel } from './ai-model';
import { createClaudeModel } from './claude-model';
import { createFakeModel } from './fake-model';
import { createOpenAiCompatibleModel } from './openai-compatible-model';

export function createAiModel(config: WorkerConfig): AiModel {
  switch (config.AI_PROVIDER) {
    case 'openai-compatible':
      return createOpenAiCompatibleModel({
        baseUrl: required(config, 'AI_BASE_URL'),
        apiKey: required(config, 'AI_API_KEY'),
        model: required(config, 'AI_MODEL'),
      });
    case 'claude':
      return createClaudeModel(required(config, 'ANTHROPIC_API_KEY'), config.AI_MODEL);
    case 'fake':
      return createFakeModel();
  }
}

function required(config: WorkerConfig, name: keyof WorkerConfig): string {
  const value = config[name];
  if (typeof value !== 'string') throw new Error(`${name} is needed for ${config.AI_PROVIDER}`);
  return value;
}
