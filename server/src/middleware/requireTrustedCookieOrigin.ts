import type { NextFunction, Request, Response } from 'express';
import { env, normalizeOrigin } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function isTrustedCookieOrigin(
  requestOrigin: string | undefined,
  requestReferer: string | undefined,
  allowedOrigins: readonly string[],
  nodeEnv: string,
): boolean {
  if (nodeEnv !== 'production') {
    return true;
  }

  if (requestOrigin) {
    return allowedOrigins.includes(normalizeOrigin(requestOrigin));
  }

  if (requestReferer) {
    try {
      const refererOrigin = normalizeOrigin(new URL(requestReferer).origin);
      return allowedOrigins.includes(refererOrigin);
    } catch {
      return false;
    }
  }

  // Require an explicit Origin/Referer header for cross-site SameSite=None cookie requests in production
  return env.REFRESH_COOKIE_SAME_SITE !== 'none';
}

export function requireTrustedCookieOrigin(req: Request, _res: Response, next: NextFunction): void {
  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  if (!isTrustedCookieOrigin(originHeader, refererHeader, env.ALLOWED_ORIGINS, env.NODE_ENV)) {
    next(new AppError('Untrusted request origin for cookie operation', 403, 'FORBIDDEN_ORIGIN'));
    return;
  }

  next();
}
