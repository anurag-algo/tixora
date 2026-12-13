import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { mapPrismaError } from '../utils/prismaErrors.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const mappedPrismaError = mapPrismaError(err);
  const normalizedError = mappedPrismaError ?? err;

  if (normalizedError instanceof AppError) {
    res.status(normalizedError.statusCode).json({
      error: {
        code: normalizedError.code,
        message: normalizedError.message,
        ...(normalizedError.details !== undefined ? { details: normalizedError.details } : {}),
      },
    });
    return;
  }

  if (normalizedError instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: normalizedError.flatten(),
      },
    });
    return;
  }

  const message =
    env.NODE_ENV === 'production'
      ? 'Internal server error'
      : normalizedError instanceof Error
        ? normalizedError.message
        : 'Internal server error';

  if (env.NODE_ENV !== 'test') {
    if (env.NODE_ENV === 'production') {
      const errorSummary =
        normalizedError instanceof Error
          ? `${normalizedError.name}: ${normalizedError.message}`
          : 'Unknown internal error';
      console.error('Unhandled error:', errorSummary);
    } else {
      console.error('Unhandled error:', normalizedError);
    }
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message,
    },
  });
}
