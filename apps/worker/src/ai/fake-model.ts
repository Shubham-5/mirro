import type { AiJobKind } from '@mirro/contracts';
import type { ClusterQuestion } from '../jobs/cluster.job';
import type { DesignQuestion } from '../jobs/critique.job';
import type { AiModel } from './ai-model';

/** Sample answers in the same shape as real ones, and clearly marked as samples. */
const ANSWERS: Record<AiJobKind, (data: never) => unknown> = {
  cluster: ({ notes }: ClusterQuestion) => {
    const middle = Math.ceil(notes.length / 2);
    return {
      themes: [notes.slice(0, middle), notes.slice(middle)].map((group, i) => ({
        label: `Sample theme ${i + 1}`,
        noteIds: group.map((note) => note.id),
      })),
    };
  },
  diagram: () => ({
    title: 'Sample diagram',
    direction: 'right',
    nodes: [
      { id: 'web', label: 'Web app', shape: 'rect' },
      { id: 'api', label: 'API', shape: 'rect' },
      { id: 'db', label: 'Database', shape: 'ellipse' },
    ],
    edges: [
      { from: 'web', to: 'api', label: 'HTTPS' },
      { from: 'api', to: 'db', label: null },
    ],
  }),
  summary: () => ({
    overview: 'Sample summary of the board.',
    keyPoints: ['First sample point', 'Second sample point'],
    actionItems: [{ task: 'Sample action', owner: 'Ann' }],
  }),
  critique: ({ parts }: DesignQuestion) => ({
    comments: parts.slice(0, 2).map((part) => ({
      target: part.id,
      problem: `Sample problem with ${part.text}.`,
      suggestion: 'Sample suggestion.',
    })),
  }),
};

export function createFakeModel(): AiModel {
  return {
    ask: async ({ kind, data, schema }) => schema.parse(ANSWERS[kind](data as never)),
  };
}
