import { can, type BoardSummary, type WorkspaceSummary } from '@mirro/contracts';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/Button';
import { ErrorText } from '@/components/ErrorText';
import * as boardEndpoints from '@/endpoints/boards';
import * as workspaceEndpoints from '@/endpoints/workspaces';
import { WorkspaceMembers } from '@/features/WorkspaceMembers';
import { BoardSection } from './components/BoardSection';
import { NEW_BOARD_TITLE } from './constants';
import type { DashboardData } from './types';

export function Dashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [managed, setManaged] = useState<WorkspaceSummary | null>(null);

  const load = useCallback(async () => {
    try {
      const [{ workspaces }, { boards }] = await Promise.all([
        workspaceEndpoints.getWorkspaces(),
        boardEndpoints.getBoards(),
      ]);
      setData({ workspaces, boards });
    } catch (problem) {
      setError((problem as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const attempt = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  const createBoard = (workspaceId: string) =>
    attempt(async () => {
      const board = await boardEndpoints.createBoard(workspaceId, NEW_BOARD_TITLE);
      navigate(`/board/${board.id}`);
    });

  const createWorkspace = () =>
    attempt(async () => {
      const name = window.prompt('Workspace name')?.trim();
      if (!name) return;
      await workspaceEndpoints.createWorkspace(name);
      await load();
    });

  const deleteBoard = (board: BoardSummary) =>
    attempt(async () => {
      if (!window.confirm(`Delete "${board.title}" for everyone? This cannot be undone.`)) return;
      await boardEndpoints.deleteBoard(board.id);
      await load();
    });

  const ownIds = new Set(data?.workspaces.map((workspace) => workspace.id));
  const shared = data?.boards.filter((board) => !ownIds.has(board.workspaceId)) ?? [];

  return (
    <div className="space-y-10">
      <ErrorText>{error}</ErrorText>
      {data?.workspaces.map((workspace) => (
        <BoardSection
          key={workspace.id}
          title={workspace.name}
          boards={data.boards.filter((board) => board.workspaceId === workspace.id)}
          onCreate={can(workspace.role, 'board:edit') ? () => createBoard(workspace.id) : null}
          onManage={can(workspace.role, 'board:manage') ? () => setManaged(workspace) : null}
          onDelete={deleteBoard}
        />
      ))}
      {shared.length > 0 && (
        <BoardSection
          title="Shared with you"
          boards={shared}
          onCreate={null}
          onManage={null}
          onDelete={deleteBoard}
        />
      )}
      {data && (
        <Button variant="plain" onClick={createWorkspace}>
          <Plus size={16} aria-hidden /> New workspace
        </Button>
      )}
      {managed && (
        <WorkspaceMembers
          workspace={managed}
          onClose={() => {
            setManaged(null);
            // You may have changed your own role.
            void load();
          }}
        />
      )}
    </div>
  );
}
