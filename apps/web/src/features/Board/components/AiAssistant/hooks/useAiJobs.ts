import type { AiJobSummary } from '@mirro/contracts';
import { useEffect, useRef, useState } from 'react';
import { getAiJobs } from '@/endpoints/aiJobs';
import { useBoard, useBoardUi } from '../../../hooks/useBoard';

/** The latest AI jobs on the board, from everyone, loaded again whenever one makes progress. */
export function useAiJobs(boardId: string, userId: string): AiJobSummary[] {
  const session = useBoard();
  const version = useBoardUi((ui) => ui.aiJobsVersion);
  const [jobs, setJobs] = useState<AiJobSummary[]>([]);
  const finished = useRef<string[] | null>(null);

  useEffect(() => {
    if (version === 0) return;
    let outdated = false;
    getAiJobs(boardId).then(
      (result) => {
        if (outdated) return;
        setJobs(result.jobs);
        const done = result.jobs
          .filter((job) => job.status === 'done' && job.requestedBy.id === userId)
          .map((job) => job.id);
        // Compared with the last list, because a quick job may never be seen running.
        const justFinished = done.find((id) => finished.current?.includes(id) === false);
        finished.current = done;
        session.updateAiUndo(done, justFinished);
      },
      // Keep showing what we have. The next change or reconnect tries again.
      () => {},
    );
    return () => {
      outdated = true;
    };
  }, [session, boardId, userId, version]);

  return jobs;
}
