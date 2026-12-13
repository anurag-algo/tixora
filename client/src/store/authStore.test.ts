import { beforeEach, describe, expect, it } from 'vitest';
import type { AuthUser } from '../types/auth';
import { useAuthStore } from './authStore';

const SAMPLE_USER: AuthUser = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Ananya Sharma',
  email: 'ananya@example.com',
  role: 'USER',
  createdAt: '2026-12-01T10:00:00.000Z',
};

describe('useAuthStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().reset();
  });

  it('stores accessToken strictly in memory without writing tokens to localStorage', () => {
    useAuthStore.getState().setSession('jwt-access-token', SAMPLE_USER);

    const state = useAuthStore.getState();
    expect(state.status).toBe('authenticated');
    expect(state.accessToken).toBe('jwt-access-token');
    expect(state.user).toEqual(SAMPLE_USER);
    expect(localStorage.length).toBe(0);
  });

  it('transitions cleanly through bootstrapping and unauthenticated states', () => {
    useAuthStore.getState().setBootstrapping();
    expect(useAuthStore.getState().status).toBe('bootstrapping');

    useAuthStore.getState().clearSession();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
  });
});
