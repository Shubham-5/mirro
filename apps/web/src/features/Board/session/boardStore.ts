import type { Role } from '@mirro/contracts';
import { createStore } from 'zustand';
import type { BoardUi } from '../types';

export const createBoardUi = (role: Role | null) =>
  createStore<BoardUi>(() => ({
    tool: 'select',
    camera: { x: 0, y: 0, zoom: 1 },
    selection: new Set(),
    editingId: null,
    commentingOn: null,
    commentsVersion: 0,
    aiOpen: false,
    aiJobsVersion: 0,
    aiUndoId: null,
    marquee: null,
    draftConnector: null,
    role,
    status: 'connecting',
    loaded: false,
    canUndo: false,
    canRedo: false,
  }));
