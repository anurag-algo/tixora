import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { logger } from '../lib/logger.js';

const VALID_REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

export function resolveRequestId(rawHeader: string | undefined): string {
  if (rawHeader && VALID_REQUEST_ID_PATTERN.test(rawHeader.trim())) {
    return rawHeader.trim();
  }

  return randomUUID();
}

export function getRequestId(res: Response): string | undefined {
  const value = res.locals['requestId'];
  return typeof value === 'string' ? value : undefined;
}

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startedAt = process.hrtime.bigint();
  const requestId = resolveRequestId(req.get('x-request-id'));
  const path = req.originalUrl.split('?')[0] ?? req.originalUrl;

  res.locals['requestId'] = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    logger.info(
      {
        requestId,
        method: req.method,
        path,
        statusCode: res.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
      },
      'HTTP request completed',
    );
  });

  next();
}
