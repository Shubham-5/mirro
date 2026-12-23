import {
  Circle,
  Frame,
  Hand,
  MousePointer2,
  MoveUpRight,
  Square,
  StickyNote,
  Type,
} from 'lucide-react';
import type { ToolButton } from './types';

export const TOOLS: ToolButton[] = [
  { tool: 'select', label: 'Select', shortcut: 'V', icon: MousePointer2 },
  { tool: 'hand', label: 'Pan', shortcut: 'H', icon: Hand },
  { tool: 'sticky', label: 'Sticky note', shortcut: 'N', icon: StickyNote },
  { tool: 'rect', label: 'Rectangle', shortcut: 'R', icon: Square },
  { tool: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: Circle },
  { tool: 'text', label: 'Text', shortcut: 'T', icon: Type },
  { tool: 'connector', label: 'Connector', shortcut: 'C', icon: MoveUpRight },
  { tool: 'frame', label: 'Frame', shortcut: 'F', icon: Frame },
];

/** People who cannot edit can still look around. */
export const VIEW_TOOLS = TOOLS.filter(({ tool }) => tool === 'select' || tool === 'hand');
