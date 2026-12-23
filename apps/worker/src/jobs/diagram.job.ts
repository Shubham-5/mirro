import { randomUUID } from 'node:crypto';
import dagre from '@dagrejs/dagre';
import { OBJECT_DEFAULTS, type Point } from '@mirro/board-model';
import type { BoardChanges, BoardObject } from '@mirro/contracts';
import { z } from 'zod';
import { JobError } from '../errors/job-error';
import { FRAME_PADDING } from '../layout/constants';
import { findFreeSpot } from '../layout/free-spot';
import { clip, UNTRUSTED_DATA_NOTE } from './text';
import type { Job } from './types';

const MOST_NODES = 60;
/** Leaves room for labels on the arrows. */
const SPACE_BETWEEN_LAYERS = 110;
const SPACE_WITHIN_LAYER = 50;

const answerSchema = z.object({
  title: z.string(),
  direction: z.enum(['down', 'right']),
  nodes: z.array(
    z.object({ id: z.string(), label: z.string(), shape: z.enum(['rect', 'ellipse']) }),
  ),
  edges: z.array(z.object({ from: z.string(), to: z.string(), label: z.string().nullable() })),
});
type Diagram = z.infer<typeof answerSchema>;

const INSTRUCTIONS = `You turn a description into a diagram of nodes and directed edges.
- Use 3 to 20 nodes with labels of 1 to 5 words. Give each node a short unique id.
- Use "rect" for steps and components, "ellipse" for starts, ends, people and data stores.
- Label an edge only when it adds something, such as a condition or protocol, in 1 to 3 words.
- Choose "down" for processes and hierarchies, "right" for data flows and architectures.
- Positions are calculated afterwards, so do not describe any.
${UNTRUSTED_DATA_NOTE}`;

export const diagramJob: Job<'diagram'> = async (ai, _objects, { prompt, near }) => {
  const diagram = await ai.ask({
    kind: 'diagram',
    instructions: INSTRUCTIONS,
    data: { description: prompt },
    schema: answerSchema,
  });
  if (diagram.nodes.length === 0) {
    throw new JobError('The AI found nothing to draw. Describe the steps or parts to show');
  }
  return (latest) => drawDiagram(diagram, near, latest);
};

export function drawDiagram(diagram: Diagram, near: Point, latest: BoardObject[]): BoardChanges {
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({
    rankdir: diagram.direction === 'down' ? 'TB' : 'LR',
    ranksep: SPACE_BETWEEN_LAYERS,
    nodesep: SPACE_WITHIN_LAYER,
  });
  graph.setDefaultEdgeLabel(() => ({}));

  const nodes = new Map(
    diagram.nodes
      .slice(0, MOST_NODES)
      .map((node) => [node.id, { ...node, objectId: randomUUID() }]),
  );
  for (const [id, { shape }] of nodes) {
    const { w, h } = OBJECT_DEFAULTS[shape];
    graph.setNode(id, { width: w, height: h });
  }
  const edges = diagram.edges.filter(
    ({ from, to }) => from !== to && nodes.has(from) && nodes.has(to),
  );
  for (const { from, to } of edges) graph.setEdge(from, to);
  dagre.layout(graph);

  const { width = 0, height = 0 } = graph.graph();
  const frame = { w: width + 2 * FRAME_PADDING, h: height + 2 * FRAME_PADDING };
  const origin = findFreeSpot(frame, near, latest);
  const centerOfNode = (id: string): Point => {
    const { x, y } = graph.node(id);
    return { x: origin.x + FRAME_PADDING + x!, y: origin.y + FRAME_PADDING + y! };
  };

  return {
    create: [
      { id: randomUUID(), type: 'frame', text: clip(diagram.title, 80), ...origin, ...frame },
      ...[...nodes].map(([id, { objectId, label, shape }]) => {
        const { w, h } = OBJECT_DEFAULTS[shape];
        const center = centerOfNode(id);
        const position = { x: center.x - w / 2, y: center.y - h / 2 };
        return { id: objectId, type: shape, text: clip(label, 80), ...position, w, h };
      }),
      ...edges.map(({ from, to, label }) => {
        const start = centerOfNode(from);
        const end = centerOfNode(to);
        return {
          id: randomUUID(),
          type: 'connector' as const,
          text: clip(label ?? '', 40),
          from: nodes.get(from)!.objectId,
          to: nodes.get(to)!.objectId,
          // Only used when someone later deletes the object at one end.
          ...start,
          w: end.x - start.x,
          h: end.y - start.y,
        };
      }),
    ],
    update: [],
  };
}
