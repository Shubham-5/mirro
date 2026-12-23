import type { FormEvent } from 'react';
import { Button } from '@/components/Button';
import type { SaveVersionFormProps } from '../../types';

export function SaveVersionForm({ onSave }: SaveVersionFormProps) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const saved = await onSave(String(new FormData(form).get('name')));
    // After a failure the name stays, so it does not have to be typed again.
    if (saved) form.reset();
  }

  return (
    <form onSubmit={submit} className="mt-4 flex gap-2">
      <input
        name="name"
        required
        maxLength={80}
        aria-label="Version name"
        placeholder="Name the current version"
        className="min-w-0 flex-1 rounded-md border border-line px-3 py-2 text-sm"
      />
      <Button type="submit" variant="plain">
        Save version
      </Button>
    </form>
  );
}
