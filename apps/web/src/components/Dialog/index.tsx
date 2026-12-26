import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { DialogProps } from './types';

export function Dialog({ title, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby={titleId}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-lg p-5 shadow-xl backdrop:bg-ink/30"
    >
      <div className="flex items-center justify-between">
        <h2 id={titleId} className="text-lg font-bold">
          {title}
        </h2>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
          <X size={18} aria-hidden />
        </button>
      </div>
      {children}
    </dialog>
  );
}
