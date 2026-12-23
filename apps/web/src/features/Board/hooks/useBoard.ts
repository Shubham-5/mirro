import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { BoardSession } from '../session/boardSession';
import type { BoardUi } from '../types';

export const BoardContext = createContext<BoardSession | null>(null);

export function useBoard(): BoardSession {
  const session = useContext(BoardContext);
  if (!session) throw new Error('useBoard must be used inside a board');
  return session;
}

export const useBoardUi = <T>(selector: (ui: BoardUi) => T): T => useStore(useBoard().ui, selector);
