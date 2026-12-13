import { create } from 'zustand';
import type { AuthUser } from '../types/auth';

export type AuthStatus = 'idle' | 'bootstrapping' | 'authenticated' | 'unauthenticated';

export interface AuthState {
  status: AuthStatus;
  accessToken: string | null;
  user: AuthUser | null;
  setBootstrapping: () => void;
  setSession: (accessToken: string, user: AuthUser) => void;
  clearSession: () => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'idle',
  accessToken: null,
  user: null,
  setBootstrapping: () => set({ status: 'bootstrapping' }),
  setSession: (accessToken, user) =>
    set({
      status: 'authenticated',
      accessToken,
      user,
    }),
  clearSession: () =>
    set({
      status: 'unauthenticated',
      accessToken: null,
      user: null,
    }),
  reset: () =>
    set({
      status: 'idle',
      accessToken: null,
      user: null,
    }),
}));
