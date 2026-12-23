import type { VersionDetails, VersionSummary } from '@mirro/contracts';
import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { ErrorText } from '@/components/ErrorText';
import { createVersion, getVersion, getVersions, restoreVersion } from '@/endpoints/versions';
import { SaveVersionForm } from './components/SaveVersionForm';
import { VersionList } from './components/VersionList';
import { VersionPreview } from './components/VersionPreview';
import type { VersionHistoryProps } from './types';

export function VersionHistory({ boardId, editable, onClose }: VersionHistoryProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [versions, setVersions] = useState<VersionSummary[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [preview, setPreview] = useState<VersionDetails | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const showError = useCallback((problem: Error) => setError(problem.message), []);

  const load = useCallback(async () => {
    const result = await getVersions(boardId);
    setVersions(result.versions);
    setSelectedId((current) => current ?? result.versions[0]?.id ?? null);
  }, [boardId]);

  useEffect(() => {
    dialog.current?.showModal();
    load().catch(showError);
  }, [load, showError]);

  useEffect(() => {
    if (!selectedId) return;
    // Clicking quickly through the list must not show an older answer that arrives late.
    let outdated = false;
    getVersion(boardId, selectedId).then((version) => {
      if (!outdated) setPreview(version);
    }, showError);
    return () => {
      outdated = true;
    };
  }, [boardId, selectedId, showError]);

  async function save(name: string): Promise<boolean> {
    setError(null);
    try {
      const { id } = await createVersion(boardId, name);
      setSelectedId(id);
      await load();
      return true;
    } catch (problem) {
      showError(problem as Error);
      return false;
    }
  }

  async function restore() {
    if (!selectedId) return;
    setRestoring(true);
    setError(null);
    try {
      // The board changes through the live connection, like any other edit.
      await restoreVersion(boardId, selectedId);
      dialog.current?.close();
    } catch (problem) {
      showError(problem as Error);
      setRestoring(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="history-title"
      className="m-auto w-[min(56rem,calc(100vw-2rem))] rounded-lg p-5 shadow-xl backdrop:bg-ink/30"
    >
      <div className="flex items-center justify-between">
        <h2 id="history-title" className="text-lg font-bold">
          Version history
        </h2>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
          <X size={18} aria-hidden />
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
      {editable && <SaveVersionForm onSave={save} />}

      {versions?.length === 0 && (
        <p className="mt-4 rounded-md border border-dashed border-line px-4 py-8 text-center text-muted">
          No versions yet. One is saved automatically every few minutes while people edit.
        </p>
      )}
      {versions && versions.length > 0 && (
        <div className="mt-4 grid gap-4 md:grid-cols-[16rem_1fr]">
          <VersionList versions={versions} selectedId={selectedId} onSelect={setSelectedId} />
          <div className="space-y-3">
            <VersionPreview objects={preview?.objects ?? []} />
            {editable && (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-muted">
                  Restoring changes the board for everyone. The current board is saved first.
                </p>
                <Button onClick={restore} disabled={restoring || preview?.id !== selectedId}>
                  Restore
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
