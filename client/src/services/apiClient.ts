import axios, {
  AxiosHeaders,
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import { getAppConfig } from '../config/env';
import { useAuthStore } from '../store/authStore';
import type { AuthSessionPayload } from '../types/auth';

interface RetriableRequestConfig extends AxiosRequestConfig {
  _authRetry?: boolean;
}

const SKIP_REFRESH_PATHS = [
  '/v1/auth/login',
  '/v1/auth/register',
  '/v1/auth/refresh',
  '/v1/auth/logout',
];

const { apiBaseUrl } = getAppConfig();

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let pendingRefreshPromise: Promise<AuthSessionPayload> | null = null;
let refreshHandler: (() => Promise<AuthSessionPayload>) | null = null;

export function registerApiRefreshHandler(handler: () => Promise<AuthSessionPayload>): void {
  refreshHandler = handler;
}

export function attachAuthTokenToConfig(
  config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    const headers = AxiosHeaders.from(config.headers);
    headers.set('Authorization', `Bearer ${token}`);
    config.headers = headers;
  }

  return config;
}

function shouldAttemptRefresh(error: AxiosError): boolean {
  if (error.response?.status !== 401 || !error.config) {
    return false;
  }

  const requestConfig = error.config as RetriableRequestConfig;
  if (requestConfig._authRetry) {
    return false;
  }

  const url = requestConfig.url ?? '';
  return !SKIP_REFRESH_PATHS.some((skipPath) => url.includes(skipPath));
}

export async function handleAuthResponseError(
  error: AxiosError,
  performRefresh: (() => Promise<AuthSessionPayload>) | null = refreshHandler,
  retryExecutor: (config: AxiosRequestConfig) => Promise<unknown> = (cfg) => apiClient.request(cfg),
): Promise<unknown> {
  if (!shouldAttemptRefresh(error) || !performRefresh || !error.config) {
    throw error;
  }

  const retryConfig: RetriableRequestConfig = {
    ...error.config,
    _authRetry: true,
  };

  try {
    if (!pendingRefreshPromise) {
      pendingRefreshPromise = performRefresh().finally(() => {
        pendingRefreshPromise = null;
      });
    }

    const session = await pendingRefreshPromise;
    useAuthStore.getState().setSession(session.accessToken, session.user);

    const headers = AxiosHeaders.from(retryConfig.headers as Record<string, string> | undefined);
    headers.set('Authorization', `Bearer ${session.accessToken}`);
    retryConfig.headers = headers;

    return await retryExecutor(retryConfig);
  } catch (refreshError) {
    useAuthStore.getState().clearSession();
    throw refreshError;
  }
}

apiClient.interceptors.request.use(attachAuthTokenToConfig);
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => handleAuthResponseError(error),
);
