import type { Member } from '@mirro/contracts';
import { useCallback, useEffect, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { ErrorText } from '@/components/ErrorText';
import { InviteForm } from '@/components/InviteForm';
import { MemberList } from '@/components/MemberList';
import {
  getWorkspaceMembers,
  removeWorkspaceMember,
  setWorkspaceMember,
} from '@/endpoints/workspaces';
import type { WorkspaceMembersProps } from './types';

export function WorkspaceMembers({ workspace, onClose }: WorkspaceMembersProps) {
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);

  /** Runs a change, then loads the list again. Tells whether it worked. */
  const attempt = useCallback(
    async (action: () => Promise<unknown>) => {
      setError(null);
      try {
        await action();
        setMembers((await getWorkspaceMembers(workspace.id)).members);
        return true;
      } catch (problem) {
        setError((problem as Error).message);
        return false;
      }
    },
    [workspace.id],
  );

  useEffect(() => {
    void attempt(async () => {});
  }, [attempt]);

  return (
    <Dialog title={`Members of ${workspace.name}`} onClose={onClose}>
      <p className="mt-1 text-sm text-muted">Members get their role on every board in here.</p>
      <ErrorText>{error}</ErrorText>
      <InviteForm
        onInvite={(email, role) => attempt(() => setWorkspaceMember(workspace.id, email, role))}
      />
      <MemberList
        members={members}
        onRemove={(userId) => attempt(() => removeWorkspaceMember(workspace.id, userId))}
      />
    </Dialog>
  );
}
