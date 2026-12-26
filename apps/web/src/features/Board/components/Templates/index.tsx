import { Dialog } from '@/components/Dialog';
import { useBoard } from '../../hooks/useBoard';
import { TEMPLATES } from './constants';
import type { TemplatesProps } from './types';
import { insertTemplate } from './utils';

export function Templates({ onClose }: TemplatesProps) {
  const session = useBoard();
  return (
    <Dialog title="Add a template" onClose={onClose}>
      <ul className="mt-4 space-y-2">
        {TEMPLATES.map((template) => (
          <li key={template.name}>
            <button
              type="button"
              onClick={() => {
                insertTemplate(session, template);
                onClose();
              }}
              className="w-full rounded-md border border-line px-4 py-3 text-left hover:bg-paper"
            >
              <span className="block font-semibold">{template.name}</span>
              <span className="text-sm text-muted">{template.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
