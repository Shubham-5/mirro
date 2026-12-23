import { useBoardUi } from '../../hooks/useBoard';
import { AiPanel } from './components/AiPanel';
import { useAiJobs } from './hooks/useAiJobs';
import type { AiAssistantProps } from './types';

export function AiAssistant({ boardId, userId }: AiAssistantProps) {
  const jobs = useAiJobs(boardId, userId);
  const open = useBoardUi((ui) => ui.aiOpen);
  return open ? <AiPanel boardId={boardId} jobs={jobs} /> : null;
}
