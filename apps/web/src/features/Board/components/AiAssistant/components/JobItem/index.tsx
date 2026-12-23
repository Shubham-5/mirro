import { KIND_TEXT, PROGRESS, STATUS_TEXT } from '../../constants';
import type { JobItemProps } from '../../types';

export function JobItem({ job, onShow, onUndo }: JobItemProps) {
  const progress = PROGRESS[job.status];
  return (
    <li className="text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{KIND_TEXT[job.kind]}</span>
        <span className="truncate text-xs text-muted">{job.requestedBy.name}</span>
      </div>
      <div className="flex items-baseline gap-3 text-muted">
        <span className="flex-1">{STATUS_TEXT[job.status]}</span>
        {job.status === 'done' && (
          <>
            <button type="button" onClick={onShow} className="text-accent hover:underline">
              Show
            </button>
            {onUndo && (
              <button type="button" onClick={onUndo} className="text-accent hover:underline">
                Undo
              </button>
            )}
          </>
        )}
      </div>
      {job.error && <p className="text-red-700">{job.error}</p>}
      {progress !== undefined && (
        <progress value={progress} aria-label="Progress" className="h-1.5 w-full accent-accent" />
      )}
    </li>
  );
}
