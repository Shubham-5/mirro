import type { AiJobInput, BoardObject } from '@mirro/contracts';
import type { AiModel } from '../ai/ai-model';
import { clusterJob } from './cluster.job';
import { critiqueJob } from './critique.job';
import { diagramJob } from './diagram.job';
import { summaryJob } from './summary.job';
import type { Draw } from './types';

export function prepareJob(ai: AiModel, objects: BoardObject[], input: AiJobInput): Promise<Draw> {
  switch (input.kind) {
    case 'cluster':
      return clusterJob(ai, objects, input);
    case 'diagram':
      return diagramJob(ai, objects, input);
    case 'summary':
      return summaryJob(ai, objects, input);
    case 'critique':
      return critiqueJob(ai, objects, input);
  }
}
