import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from '../../store/authStore';
import { RequireAuth, RequireRole } from './ProtectedRoute';

function LoginProbe() {
  const location = useLocation();
  return <div data-testid="login-probe">{`${location.pathname}${location.search}`}</div>;
}

describe('ProtectedRoute guards (RequireAuth and RequireRole)', () => {
  beforeEach(() => {
    useAuthStore.getState().reset();
  });

  it('shows accessible loading status while auth session is bootstrapping', () => {
    useAuthStore.getState().setBootstrapping();

    render(
      <MemoryRouter initialEntries={['/my-bookings']}>
        <Routes>
          <Route
            path="/my-bookings"
            element={
              <RequireAuth>
                <div>Secret Bookings</div>
              </RequireAuth>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('status', { name: /verifying session/i })).toBeInTheDocument();
    expect(screen.queryByText('Secret Bookings')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated visitors to /login with encoded redirect query parameter', () => {
    useAuthStore.getState().clearSession();

    render(
      <MemoryRouter initialEntries={['/my-bookings']}>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route
            path="/my-bookings"
            element={
              <RequireAuth>
                <div>Secret Bookings</div>
              </RequireAuth>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('login-probe')).toHaveTextContent('/login?redirect=%2Fmy-bookings');
  });

  it('blocks unauthorized roles with a 403 access denied view and allows matching roles', () => {
    useAuthStore.getState().setSession('user-jwt', {
      id: '1',
      name: 'Customer',
      email: 'user@example.com',
      role: 'USER',
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    const { rerender } = render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <RequireRole allowedRoles={['ADMIN']}>
                  <div>Admin Dashboard</div>
                </RequireRole>
              </RequireAuth>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    expect(screen.queryByText('Admin Dashboard')).not.toBeInTheDocument();

    act(() => {
      useAuthStore.getState().setSession('admin-jwt', {
        id: '2',
        name: 'Admin',
        email: 'admin@example.com',
        role: 'ADMIN',
        createdAt: '2026-12-01T00:00:00.000Z',
      });
    });

    rerender(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <RequireRole allowedRoles={['ADMIN']}>
                  <div>Admin Dashboard</div>
                </RequireRole>
              </RequireAuth>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
  });
});
