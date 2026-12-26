import { can, MAX_NOTES_TO_GROUP } from '@mirro/contracts';
import { X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/Button';
import { ErrorText } from '@/components/ErrorText';
import { createAiJob, undoAiJob } from '@/endpoints/aiJobs';
import { useBoard, useBoardUi } from '../../../../hooks/useBoard';
import type { AiPanelProps, StartJob } from '../../types';
import { DiagramForm } from '../DiagramForm';
import { JobItem } from '../JobItem';

export function AiPanel({ boardId, jobs }: AiPanelProps) {
  const session = useBoard();
  const selection = useBoardUi((ui) => ui.selection);
  const editable = useBoardUi((ui) => can(ui.role, 'board:edit'));
  const [error, setError] = useState<string | null>(null);
  const noteIds = [...selection].filter((id) => session.scene.get(id)?.type === 'sticky');

  const canGroup = noteIds.length >= 2 && noteIds.length <= MAX_NOTES_TO_GROUP;

  async function attempt(action: () => Promise<unknown>): Promise<boolean> {
    setError(null);
    try {
      await action();
      session.reloadAiJobs();
      return true;
    } catch (problem) {
      setError((problem as Error).message);
      return false;
    }
  }

  const start: StartJob = (input) => attempt(() => createAiJob(boardId, input));

  return (
    <aside
      aria-label="AI assistant"
      className="absolute inset-x-3 bottom-20 z-10 flex max-h-[60dvh] flex-col gap-4 overflow-y-auto rounded-lg border border-line bg-white p-4 shadow-md sm:top-20 sm:bottom-auto sm:left-auto sm:max-h-[calc(100dvh-10rem)] sm:w-80"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-bold">AI assistant</h2>
        <button type="button" aria-label="Close AI assistant" onClick={() => session.closeAi()}>
          <X size={18} aria-hidden />
        </button>
      </div>
      {editable && (
        <>
          <div className="space-y-2">
            <Button
              variant="plain"
              className="w-full"
              disabled={!canGroup}
              onClick={() => start({ kind: 'cluster', objectIds: noteIds })}
            >
              Group selected notes into themes
            </Button>
            {!canGroup && (
              <p className="text-xs text-muted">
                Select 2 to {MAX_NOTES_TO_GROUP} sticky notes to group them.
              </p>
            )}
            <Button
              variant="plain"
              className="w-full"
              onClick={() => start({ kind: 'summary', near: session.viewCenter() })}
            >
              Summarise the board
            </Button>
            <Button variant="plain" className="w-full" onClick={() => start({ kind: 'critique' })}>
              Critique my system design
            </Button>
          </div>
          <DiagramForm
            onStart={(prompt) => start({ kind: 'diagram', prompt, near: session.viewCenter() })}
          />
        </>
      )}
      <ErrorText>{error}</ErrorText>
      {jobs.length > 0 && (
        <ul aria-label="AI activity" className="space-y-3 border-t border-line pt-3">
          {jobs.map((job) => (
            <JobItem
              key={job.id}
              job={job}
              onShow={() => session.showObjects(job.objectIds)}
              onUndo={editable ? () => void attempt(() => undoAiJob(boardId, job.id)) : null}
            />
          ))}
        </ul>
      )}
    </aside>
  );
}
