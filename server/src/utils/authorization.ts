import { Role } from '@prisma/client';
import { AppError } from './AppError.js';

export function createUnauthorizedError(message = 'Authentication required'): AppError {
  return new AppError(message, 401, 'UNAUTHORIZED');
}

export function createForbiddenError(message = 'Forbidden: insufficient permissions'): AppError {
  return new AppError(message, 403, 'FORBIDDEN');
}

export interface ResourceAccessActor {
  id: string;
  role: Role;
}

export interface AssertResourceAccessInput {
  actor: ResourceAccessActor;
  ownerId: string;
  allowAdmin?: boolean;
}

/**
 * Enforce resource ownership (and optional ADMIN override) in service-layer logic.
 */
export function assertResourceAccess({
  actor,
  ownerId,
  allowAdmin = true,
}: AssertResourceAccessInput): void {
  if (actor.id === ownerId) {
    return;
  }

  if (allowAdmin && actor.role === Role.ADMIN) {
    return;
  }

  throw createForbiddenError('Forbidden: you do not have access to this resource');
}
