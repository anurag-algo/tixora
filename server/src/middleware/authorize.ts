import type { Role } from '@prisma/client';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { createForbiddenError, createUnauthorizedError } from '../utils/authorization.js';

/**
 * Enforce that the authenticated request user holds one of the allowed roles.
 */
export function authorizeRoles(...allowedRoles: Role[]): RequestHandler {
  if (allowedRoles.length === 0) {
    throw new Error('authorizeRoles requires at least one role');
  }

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw createUnauthorizedError();
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw createForbiddenError();
    }

    next();
  };
}
