import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { ErrorText } from '@/components/ErrorText';
import { downloadFile } from '@/utils/downloadFile';
import { useBoard } from '../../hooks/useBoard';
import { FORMATS } from './constants';
import type { ExportBoardProps, ExportFormat } from './types';
import { createFile } from './utils';

export function ExportBoard({ onClose }: ExportBoardProps) {
  const session = useBoard();
  const [error, setError] = useState<string | null>(null);

  async function save(format: ExportFormat) {
    setError(null);
    try {
      downloadFile(await createFile(session.scene, format), `mirro-board.${format}`);
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  return (
    <Dialog title="Export board" onClose={onClose}>
      <ErrorText>{error}</ErrorText>
      <ul className="mt-4 space-y-2">
        {FORMATS.map(({ format, label, hint }) => (
          <li key={format}>
            <button
              type="button"
              onClick={() => save(format)}
              className="w-full rounded-md border border-line px-4 py-3 text-left hover:bg-paper"
            >
              <span className="block font-semibold">{label}</span>
              <span className="text-sm text-muted">{hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
