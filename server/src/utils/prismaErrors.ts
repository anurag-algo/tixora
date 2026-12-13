import { Prisma } from '@prisma/client';
import { AppError } from './AppError.js';

export interface PrismaErrorMappingOptions {
  uniqueConflictMessage?: string;
  uniqueConflictCode?: string;
}

/**
 * Translate Prisma client errors into safe AppError instances without exposing DB internals.
 * Preserves the raw exception on `AppError.cause` for structured server-side logging.
 */
export function mapPrismaError(
  error: unknown,
  options: PrismaErrorMappingOptions = {},
): AppError | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return new AppError(
        options.uniqueConflictMessage ?? 'Resource already exists',
        409,
        options.uniqueConflictCode ?? 'CONFLICT',
      );
    }

    return new AppError(
      'Database operation failed',
      500,
      'DATABASE_ERROR',
      undefined,
      false,
      error,
    );
  }

  if (
    error instanceof Prisma.PrismaClientValidationError ||
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientRustPanicError
  ) {
    return new AppError('Database service error', 500, 'DATABASE_ERROR', undefined, false, error);
  }

  return null;
}

/**
 * Execute a Prisma operation and rethrow any Prisma error as a mapped AppError.
 */
export async function withPrismaErrorMapping<T>(
  operation: () => Promise<T>,
  options: PrismaErrorMappingOptions = {},
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    const mapped = mapPrismaError(error, options);
    if (mapped) {
      throw mapped;
    }
    throw error;
  }
}
