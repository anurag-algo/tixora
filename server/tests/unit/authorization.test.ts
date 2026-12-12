import { Role } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { authorizeRoles } from '../../src/middleware/authorize.js';
import { AppError } from '../../src/utils/AppError.js';
import { assertResourceAccess } from '../../src/utils/authorization.js';

describe('assertResourceAccess ownership enforcement', () => {
  it('allows the resource owner to access their own resource', () => {
    expect(() =>
      assertResourceAccess({
        actor: { id: 'user-1', role: Role.USER },
        ownerId: 'user-1',
      }),
    ).not.toThrow();
  });

  it('rejects a non-owner USER with a 403 AppError', () => {
    try {
      assertResourceAccess({
        actor: { id: 'user-2', role: Role.USER },
        ownerId: 'user-1',
      });
      expect.unreachable('Expected assertResourceAccess to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(403);
      expect((error as AppError).code).toBe('FORBIDDEN');
    }
  });

  it('allows ADMIN override by default and rejects when allowAdmin is false', () => {
    expect(() =>
      assertResourceAccess({
        actor: { id: 'admin-1', role: Role.ADMIN },
        ownerId: 'user-1',
      }),
    ).not.toThrow();

    expect(() =>
      assertResourceAccess({
        actor: { id: 'admin-1', role: Role.ADMIN },
        ownerId: 'user-1',
        allowAdmin: false,
      }),
    ).toThrow(AppError);
  });

  it('throws at setup if authorizeRoles is invoked with zero roles', () => {
    expect(() => authorizeRoles()).toThrow('authorizeRoles requires at least one role');
  });
});
