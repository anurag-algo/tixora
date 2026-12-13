import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as envConfig from '../config/env';
import * as authApi from '../services/authApi';
import { useAuthStore } from '../store/authStore';
import { createNormalizedApiError } from '../utils/apiError';
import { AuthPage } from './AuthPage';

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-route">{`${location.pathname}${location.search}`}</div>;
}

function renderAuthRoute(initialEntry = '/login') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<AuthPage initialMode="login" />} />
          <Route path="/register" element={<AuthPage initialMode="register" />} />
          <Route path="/" element={<LocationDisplay />} />
          <Route path="/my-bookings" element={<LocationDisplay />} />
          <Route path="/admin" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AuthPage (/login and /register)', () => {
  beforeEach(() => {
    useAuthStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('toggles password visibility and mode tabs, without any ADMIN role option', () => {
    renderAuthRoute('/login');

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput.type).toBe('text');
    expect(screen.getByRole('button', { name: /hide password/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /create account/i }));
    expect(
      screen.getByRole('heading', { name: /create your tixora account/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeInTheDocument();
  });

  it('shows Zod validation messages on empty login or weak registration password', async () => {
    renderAuthRoute('/register');

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'bad-email' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'weak' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/full name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
  });

  it('logs in customer, stores in-memory session, and redirects safely to redirect target', async () => {
    vi.spyOn(authApi, 'loginUserApi').mockResolvedValueOnce({
      accessToken: 'jwt-customer-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: {
        id: '11111111-1111-1111-1111-111111111111',
        name: 'Ananya Sharma',
        email: 'ananya@example.com',
        role: 'USER',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    });

    renderAuthRoute('/login?redirect=%2Fmy-bookings');

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'ananya@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'Customer@123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(useAuthStore.getState().status).toBe('authenticated');
      expect(useAuthStore.getState().accessToken).toBe('jwt-customer-token');
    });

    expect(await screen.findByTestId('current-route')).toHaveTextContent('/my-bookings');
  });

  it('displays normalized backend error banner on invalid credentials', async () => {
    vi.spyOn(authApi, 'loginUserApi').mockRejectedValueOnce(
      createNormalizedApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'),
    );

    renderAuthRoute('/login');

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'wrong@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'WrongPass@1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('registers customer account and signs in cleanly', async () => {
    const registerSpy = vi.spyOn(authApi, 'registerUserApi').mockResolvedValueOnce({
      id: '22222222-2222-2222-2222-222222222222',
      name: 'Rohan Verma',
      email: 'rohan@example.com',
      role: 'USER',
      createdAt: '2026-12-10T10:00:00.000Z',
    });

    const loginSpy = vi.spyOn(authApi, 'loginUserApi').mockResolvedValueOnce({
      accessToken: 'jwt-new-user',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: {
        id: '22222222-2222-2222-2222-222222222222',
        name: 'Rohan Verma',
        email: 'rohan@example.com',
        role: 'USER',
        createdAt: '2026-12-10T10:00:00.000Z',
      },
    });

    renderAuthRoute('/register');

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Rohan Verma' } });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'rohan@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'Strong@123' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledWith({
        name: 'Rohan Verma',
        email: 'rohan@example.com',
        password: 'Strong@123',
      });
      expect(loginSpy).toHaveBeenCalledWith({
        email: 'rohan@example.com',
        password: 'Strong@123',
      });
    });

    expect(await screen.findByTestId('current-route')).toHaveTextContent('/');
  });

  it('redirects already authenticated users away from /login and /register', async () => {
    useAuthStore.getState().setSession('jwt-user', {
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      role: 'USER',
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    renderAuthRoute('/register');
    expect(await screen.findByTestId('current-route')).toHaveTextContent('/');
    expect(screen.queryByRole('button', { name: /create account/i })).not.toBeInTheDocument();
  });

  it('supports login and signup with Google account in Demo Mode', async () => {
    window.localStorage.clear();
    vi.spyOn(envConfig, 'isDemoModeEnabled').mockReturnValue(true);

    renderAuthRoute('/login');

    fireEvent.click(screen.getByRole('button', { name: /continue with google/i }));
    expect(
      await screen.findByRole('dialog', { name: /continue with google/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/google full name/i), {
      target: { value: 'Karan Johar' },
    });
    fireEvent.change(screen.getByLabelText(/google email/i), {
      target: { value: 'karan.test@gmail.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /continue with this google account/i }));

    await waitFor(() => {
      expect(useAuthStore.getState().status).toBe('authenticated');
      expect(useAuthStore.getState().user?.email).toBe('karan.test@gmail.com');
      expect(useAuthStore.getState().user?.role).toBe('USER');
    });

    expect(await screen.findByTestId('current-route')).toHaveTextContent('/');
  });

  it('shows honest Google Sign-In configuration notice in API mode when VITE_GOOGLE_CLIENT_ID is unset', async () => {
    vi.spyOn(envConfig, 'isDemoModeEnabled').mockReturnValue(false);

    renderAuthRoute('/login');

    fireEvent.click(screen.getByRole('button', { name: /continue with google/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/google sign-in is not configured/i);
  });
});
