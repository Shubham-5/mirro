import { create } from 'zustand';
import { getProfile } from '@/endpoints/auth';
import { ApiError } from '@/utils/apiCall';
import { clearToken, getToken, saveToken, takeTokenFromAddress } from '@/utils/token';
import { PROFILE_KEY } from './constants';
import type { AuthState } from './types';

/** Once per page load. A second answer would replace `user` and so reopen the open board. */
let restoring: Promise<void> | undefined;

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

  restore: () => (restoring ??= restoreUser()),
}));

/** Loads the profile of whoever was logged in when the page opened. */
async function restoreUser(): Promise<void> {
  takeTokenFromAddress();
  if (!getToken()) return useAuth.setState({ status: 'signed-out' });
  try {
    const user = await getProfile();
    localStorage.setItem(PROFILE_KEY, JSON.stringify(user));
    useAuth.setState({ user, status: 'signed-in' });
  } catch (error) {
    // Being offline is not a reason to log someone out: their boards are stored locally.
    const cached = localStorage.getItem(PROFILE_KEY);
    if (error instanceof ApiError && error.status !== 401 && cached) {
      return useAuth.setState({ user: JSON.parse(cached), status: 'signed-in' });
    }
    useAuth.setState({ user: null, status: 'signed-out' });
  }
}
