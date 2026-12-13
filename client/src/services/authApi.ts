import type {
  AuthSessionPayload,
  AuthUser,
  GoogleAuthRequestPayload,
  LoginRequestPayload,
  LogoutAllPayload,
  RegisterRequestPayload,
} from '../types/auth';
import type { ApiSuccessEnvelope } from '../types/event';
import { apiClient, registerApiRefreshHandler } from './apiClient';

export async function registerUserApi(payload: RegisterRequestPayload): Promise<AuthUser> {
  const response = await apiClient.post<ApiSuccessEnvelope<{ user: AuthUser }>>(
    '/v1/auth/register',
    {
      name: payload.name,
      email: payload.email,
      password: payload.password,
    },
  );
  return response.data.data.user;
}

export async function loginUserApi(payload: LoginRequestPayload): Promise<AuthSessionPayload> {
  const response = await apiClient.post<ApiSuccessEnvelope<AuthSessionPayload>>('/v1/auth/login', {
    email: payload.email,
    password: payload.password,
  });
  return response.data.data;
}

export async function googleAuthApi(
  payload: GoogleAuthRequestPayload,
): Promise<AuthSessionPayload> {
  const response = await apiClient.post<ApiSuccessEnvelope<AuthSessionPayload>>(
    '/v1/auth/google',
    payload,
  );
  return response.data.data;
}

export async function refreshSessionApi(): Promise<AuthSessionPayload> {
  const response = await apiClient.post<ApiSuccessEnvelope<AuthSessionPayload>>('/v1/auth/refresh');
  return response.data.data;
}

export async function logoutUserApi(): Promise<void> {
  await apiClient.post<ApiSuccessEnvelope<null>>('/v1/auth/logout');
}

export async function logoutAllSessionsApi(): Promise<LogoutAllPayload> {
  const response =
    await apiClient.post<ApiSuccessEnvelope<LogoutAllPayload>>('/v1/auth/logout-all');
  return response.data.data;
}

registerApiRefreshHandler(refreshSessionApi);
