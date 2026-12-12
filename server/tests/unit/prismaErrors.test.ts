import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../src/utils/AppError.js';
import { mapPrismaError, withPrismaErrorMapping } from '../../src/utils/prismaErrors.js';

describe('prismaErrors', () => {
  it('maps P2002 unique constraint error to 409 AppError without exposing DB internals', () => {
    const prismaError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the constraint: `users_email_key`',
      { code: 'P2002', clientVersion: '7.10.1' },
    );

    const mapped = mapPrismaError(prismaError, {
      uniqueConflictMessage: 'An account with this email already exists',
      uniqueConflictCode: 'EMAIL_ALREADY_EXISTS',
    });

    expect(mapped).toBeInstanceOf(AppError);
    expect(mapped?.statusCode).toBe(409);
    expect(mapped?.code).toBe('EMAIL_ALREADY_EXISTS');
    expect(mapped?.message).toBe('An account with this email already exists');
    expect(mapped?.message).not.toContain('users_email_key');
  });

  it('maps other Prisma known request errors to a safe 500 DATABASE_ERROR', () => {
    const prismaError = new Prisma.PrismaClientKnownRequestError(
      'Raw internal constraint or SQL details',
      { code: 'P2025', clientVersion: '7.10.1' },
    );

    const mapped = mapPrismaError(prismaError);

    expect(mapped).toBeInstanceOf(AppError);
    expect(mapped?.statusCode).toBe(500);
    expect(mapped?.code).toBe('DATABASE_ERROR');
    expect(mapped?.message).toBe('Database operation failed');
  });

  it('maps Prisma initialization errors without leaking connection strings', () => {
    const initError = new Prisma.PrismaClientInitializationError(
      'Can`t reach database server at postgresql://secret',
      '7.10.1',
    );

    const mapped = mapPrismaError(initError);

    expect(mapped).toBeInstanceOf(AppError);
    expect(mapped?.statusCode).toBe(500);
    expect(mapped?.code).toBe('DATABASE_ERROR');
    expect(mapped?.message).not.toContain('postgresql://');
  });

  it('rethrows mapped errors from withPrismaErrorMapping and passes through non-Prisma errors', async () => {
    const prismaError = new Prisma.PrismaClientKnownRequestError('Unique fail', {
      code: 'P2002',
      clientVersion: '7.10.1',
    });

    await expect(
      withPrismaErrorMapping(() => Promise.reject(prismaError), {
        uniqueConflictMessage: 'Duplicate',
        uniqueConflictCode: 'DUPLICATE',
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'DUPLICATE', message: 'Duplicate' });

    const nonPrismaError = new Error('Unexpected application bug');
    await expect(withPrismaErrorMapping(() => Promise.reject(nonPrismaError))).rejects.toBe(
      nonPrismaError,
    );
  });
});
