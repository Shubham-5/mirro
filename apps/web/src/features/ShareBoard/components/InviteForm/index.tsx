import type { Role } from '@mirro/contracts';
import type { FormEvent } from 'react';
import { Button } from '@/components/Button';
import { setMember } from '@/endpoints/sharing';
import { INVITE_ROLES } from '../../constants';
import type { InviteFormProps } from '../../types';

export function InviteForm({ boardId, attempt }: InviteFormProps) {
  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void attempt(async () => {
      await setMember(boardId, String(data.get('email')), data.get('role') as Role);
      form.reset();
    });
  }

  return (
    <form onSubmit={invite} className="mt-4 flex gap-2">
      <input
        name="email"
        type="email"
        required
        aria-label="Email of the person to invite"
        placeholder="Email of a Mirro user"
        className="min-w-0 flex-1 rounded-md border border-line px-3 py-2 text-sm"
      />
      <select
        name="role"
        aria-label="Role"
        defaultValue="editor"
        className="rounded-md border border-line px-2 text-sm"
      >
        {INVITE_ROLES.map((role) => (
          <option key={role}>{role}</option>
        ))}
      </select>
      <Button type="submit">Invite</Button>
    </form>
  );
}
