import type { FormEvent } from 'react';
import { Button } from '@/components/Button';
import { MAX_PROMPT_LENGTH } from '../../constants';
import type { DiagramFormProps } from '../../types';

export function DiagramForm({ onStart }: DiagramFormProps) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const started = await onStart(String(new FormData(form).get('prompt')));
    if (started) form.reset();
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <textarea
        name="prompt"
        required
        rows={3}
        maxLength={MAX_PROMPT_LENGTH}
        aria-label="Describe a diagram"
        placeholder="Describe a diagram: a user signs up, gets an email, confirms it…"
        className="w-full resize-none rounded-md border border-line px-3 py-2 text-sm"
      />
      <Button type="submit" className="w-full">
        Draw diagram
      </Button>
    </form>
  );
}
