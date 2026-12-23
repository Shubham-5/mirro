import type { AuthResponse, UserProfile } from '@mirro/contracts';

export type AuthState = {
  user: UserProfile | null;
  status: 'loading' | 'signed-in' | 'signed-out';
  signIn: (response: AuthResponse) => void;
  signOut: () => void;
  restore: () => Promise<void>;
};
