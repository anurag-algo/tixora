import type { NextFunction, Request, Response } from 'express';
import { findUserById } from '../modules/auth/auth.repository.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/jwt.js';

function createUnauthorizedError(): AppError {
  return new AppError('Authentication required', 401, 'UNAUTHORIZED');
}

function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) {
    return null;
  }

  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return null;
  }

  return parts[1];
}

/**
 * Verify access JWT and hydrate `req.user` from PostgreSQL.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    next(createUnauthorizedError());
    return;
  }

  let userId: string;
  try {
    const claims = verifyAccessToken(token);
    if (!claims.sub) {
      next(createUnauthorizedError());
      return;
    }
    userId = claims.sub;
  } catch {
    next(createUnauthorizedError());
    return;
  }

  const user = await findUserById(userId);
  if (!user) {
    next(createUnauthorizedError());
    return;
  }

  req.user = user;
  next();
}
