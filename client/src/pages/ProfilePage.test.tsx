import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../services/authApi';
import { useAuthStore } from '../store/authStore';
import { ProfilePage } from './ProfilePage';

function renderProfile() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/profile']}>
        <Routes>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/login" element={<div>Login Screen</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProfilePage (/profile)', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession('user-jwt', {
      id: 'user-1',
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      role: 'USER',
      createdAt: '2026-12-01T10:00:00.000Z',
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().reset();
  });

  it('displays account details and supports logout-all session revocation', async () => {
    const logoutAllSpy = vi
      .spyOn(authApi, 'logoutAllSessionsApi')
      .mockResolvedValueOnce({ revokedCount: 2 });

    renderProfile();

    expect(screen.getByText('Ananya Sharma')).toBeInTheDocument();
    expect(screen.getByText('ananya@example.com')).toBeInTheDocument();
    expect(screen.getByText('USER')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sign out all devices/i }));

    await waitFor(() => {
      expect(logoutAllSpy).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState().status).toBe('unauthenticated');
    });
  });
});
