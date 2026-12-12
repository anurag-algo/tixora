import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { createUnauthorizedError } from '../../utils/authorization.js';
import {
  clearRefreshTokenCookie,
  REFRESH_COOKIE_NAME,
  setRefreshTokenCookie,
} from '../../utils/refreshToken.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';
import {
  loginUser,
  logoutAllUserSessions,
  logoutCurrentSession,
  refreshSession,
  registerUser,
} from './auth.service.js';

export async function registerController(
  req: Request<Record<string, never>, unknown, RegisterInput>,
  res: Response,
): Promise<void> {
  const user = await registerUser(req.body);

  sendSuccess(res, 201, 'User registered successfully', { user });
}

export async function loginController(
  req: Request<Record<string, never>, unknown, LoginInput>,
  res: Response,
): Promise<void> {
  const { refreshToken, ...responsePayload } = await loginUser(req.body);
  setRefreshTokenCookie(res, refreshToken);

  sendSuccess(res, 200, 'Login successful', responsePayload);
}

export async function refreshController(req: Request, res: Response): Promise<void> {
  const rawToken: unknown = req.cookies?.[REFRESH_COOKIE_NAME];

  try {
    const { refreshToken, ...responsePayload } = await refreshSession(rawToken);
    setRefreshTokenCookie(res, refreshToken);

    sendSuccess(res, 200, 'Token refreshed successfully', responsePayload);
  } catch (error) {
    clearRefreshTokenCookie(res);
    throw error;
  }
}

export async function logoutController(req: Request, res: Response): Promise<void> {
  const rawToken: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
  await logoutCurrentSession(rawToken);
  clearRefreshTokenCookie(res);

  sendSuccess(res, 200, 'Logged out successfully', null);
}

export async function logoutAllController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw createUnauthorizedError();
  }

  const result = await logoutAllUserSessions(req.user.id);
  clearRefreshTokenCookie(res);

  sendSuccess(res, 200, 'All sessions revoked successfully', result);
}
