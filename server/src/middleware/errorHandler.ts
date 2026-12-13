import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { logger, serializeSafeError } from '../lib/logger.js';
import { AppError } from '../utils/AppError.js';
import { mapPrismaError } from '../utils/prismaErrors.js';
import { getRequestId } from './requestLogger.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const mappedPrismaError = mapPrismaError(err);
  const normalizedError = mappedPrismaError ?? err;
  const requestId = getRequestId(res);
  const path = req.originalUrl.split('?')[0] ?? req.originalUrl;

  if (normalizedError instanceof AppError) {
    if (normalizedError.statusCode >= 500 || !normalizedError.isOperational) {
      logger.error(
        {
          requestId,
          method: req.method,
          path,
          statusCode: normalizedError.statusCode,
          code: normalizedError.code,
          err: serializeSafeError(normalizedError.cause ?? normalizedError),
        },
        'Unhandled server error',
      );
    }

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

  logger.error(
    {
      requestId,
      method: req.method,
      path,
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      err: serializeSafeError(normalizedError),
    },
    'Unhandled exception',
  );

  const message =
    env.NODE_ENV === 'production'
      ? 'Internal server error'
      : normalizedError instanceof Error
        ? normalizedError.message
        : 'Internal server error';

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message,
    },
  });
}
