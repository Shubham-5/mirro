import { create } from 'zustand';
import { getProfile } from '@/endpoints/auth';
import { ApiError } from '@/utils/apiCall';
import { clearToken, getToken, saveToken, takeTokenFromAddress } from '@/utils/token';
import { PROFILE_KEY } from './constants';
import type { AuthState } from './types';

export const useAuth = create<AuthState>((set) => ({
  user: null,
  status: 'loading',

  signIn: ({ token, user }) => {
    saveToken(token);
    set({ user, status: 'signed-in' });
  },

  signOut: () => {
    clearToken();
    localStorage.removeItem(PROFILE_KEY);
    set({ user: null, status: 'signed-out' });
  },

  restore: async () => {
    takeTokenFromAddress();
    if (!getToken()) return set({ status: 'signed-out' });
    try {
      const user = await getProfile();
      localStorage.setItem(PROFILE_KEY, JSON.stringify(user));
      set({ user, status: 'signed-in' });
    } catch (error) {
      // Being offline is not a reason to log someone out: their boards are stored locally.
      const cached = localStorage.getItem(PROFILE_KEY);
      if (error instanceof ApiError && error.status !== 401 && cached) {
        return set({ user: JSON.parse(cached), status: 'signed-in' });
      }
      set({ user: null, status: 'signed-out' });
    }
  },
}));
