import type { NextFunction, Request, Response } from 'express';
import { findUserById } from '../modules/auth/auth.repository.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/jwt.js';

function createUnauthorizedError(): AppError {
  return new AppError('Authentication required', 401, 'UNAUTHORIZED');
}

function extractBearerToken(authorizationHeader: string | undefined): string {
  if (!authorizationHeader) {
    throw createUnauthorizedError();
  }

  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    throw createUnauthorizedError();
  }

  return parts[1];
}

function verifySubjectFromToken(token: string): string {
  try {
    const claims = verifyAccessToken(token);
    if (!claims.sub) {
      throw createUnauthorizedError();
    }
    return claims.sub;
  } catch {
    throw createUnauthorizedError();
  }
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
  const userId = verifySubjectFromToken(token);

  const user = await findUserById(userId);
  if (!user) {
    throw createUnauthorizedError();
  }

  req.user = user;
  next();
}
