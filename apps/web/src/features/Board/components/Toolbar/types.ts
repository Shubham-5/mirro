import type { LucideIcon } from 'lucide-react';
import type { Tool } from '../../types';

export type ToolButton = { tool: Tool; label: string; shortcut: string; icon: LucideIcon };
