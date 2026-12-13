import type { AxiosError, AxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../store/authStore';
import type { AuthUser } from '../types/auth';
import { apiClient, attachAuthTokenToConfig, handleAuthResponseError } from './apiClient';
import {
  loginUserApi,
  logoutAllSessionsApi,
  logoutUserApi,
  refreshSessionApi,
  registerUserApi,
} from './authApi';

const SAMPLE_USER: AuthUser = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Ananya Sharma',
  email: 'ananya@example.com',
  role: 'USER',
  createdAt: '2026-12-01T10:00:00.000Z',
};

describe('authApi and Axios auth interceptors', () => {
  beforeEach(() => {
    useAuthStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts registration payload strictly without role field and returns user', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'User registered successfully',
        data: { user: SAMPLE_USER },
      },
    });

    const user = await registerUserApi({
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      password: 'Password@123',
    });

    expect(postSpy).toHaveBeenCalledWith('/v1/auth/register', {
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      password: 'Password@123',
    });
    expect(user).toEqual(SAMPLE_USER);
  });

  it('logs in, refreshes via cookie, logs out, and revokes all sessions', async () => {
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Login successful',
          data: {
            accessToken: 'token-1',
            tokenType: 'Bearer',
            expiresIn: 900,
            user: SAMPLE_USER,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Token refreshed successfully',
          data: {
            accessToken: 'token-2',
            tokenType: 'Bearer',
            expiresIn: 900,
            user: SAMPLE_USER,
          },
        },
      })
      .mockResolvedValueOnce({
        data: { success: true, message: 'Logged out successfully', data: null },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'All sessions revoked successfully',
          data: { revokedCount: 3 },
        },
      });

    const loginRes = await loginUserApi({
      email: 'ananya@example.com',
      password: 'Password@123',
    });
    expect(loginRes.accessToken).toBe('token-1');

    const refreshRes = await refreshSessionApi();
    expect(refreshRes.accessToken).toBe('token-2');
    expect(postSpy).toHaveBeenNthCalledWith(2, '/v1/auth/refresh');

    await logoutUserApi();
    expect(postSpy).toHaveBeenNthCalledWith(3, '/v1/auth/logout');

    const logoutAllRes = await logoutAllSessionsApi();
    expect(logoutAllRes.revokedCount).toBe(3);
    expect(postSpy).toHaveBeenNthCalledWith(4, '/v1/auth/logout-all');
  });

  it('attaches Bearer token on requests and performs single-flight refresh on 401 before retrying once', async () => {
    useAuthStore.getState().setSession('expired-token', SAMPLE_USER);

    const requestConfig = attachAuthTokenToConfig({ headers: {} } as never);
    expect(requestConfig.headers.Authorization).toBe('Bearer expired-token');

    const refreshFn = vi.fn().mockResolvedValue({
      accessToken: 'fresh-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: SAMPLE_USER,
    });
    const retryRequest = vi.fn().mockResolvedValue({ data: { ok: true } });

    const unauthorizedError = {
      config: { url: '/v1/bookings/me', headers: {} } as AxiosRequestConfig,
      response: { status: 401 },
    } as AxiosError;

    const result = await handleAuthResponseError(unauthorizedError, refreshFn, retryRequest);

    expect(refreshFn).toHaveBeenCalledTimes(1);
    expect(retryRequest).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().accessToken).toBe('fresh-token');
    expect(result).toEqual({ data: { ok: true } });
  });

  it('does not attempt refresh on /v1/auth/login 401 and clears session if refresh fails', async () => {
    useAuthStore.getState().setSession('stale-token', SAMPLE_USER);

    const refreshFn = vi.fn().mockRejectedValue(new Error('Refresh expired'));
    const retryRequest = vi.fn();

    const loginError = {
      config: { url: '/v1/auth/login', headers: {} } as AxiosRequestConfig,
      response: { status: 401 },
    } as AxiosError;

    await expect(handleAuthResponseError(loginError, refreshFn, retryRequest)).rejects.toBe(
      loginError,
    );
    expect(refreshFn).not.toHaveBeenCalled();

    const protectedError = {
      config: { url: '/v1/bookings/me', headers: {} } as AxiosRequestConfig,
      response: { status: 401 },
    } as AxiosError;

    await expect(handleAuthResponseError(protectedError, refreshFn, retryRequest)).rejects.toThrow(
      'Refresh expired',
    );
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().accessToken).toBeNull();
  });
});
