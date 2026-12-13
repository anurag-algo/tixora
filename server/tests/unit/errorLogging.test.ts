import { Prisma } from '@prisma/client';
import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logger, sanitizeLogString } from '../../src/lib/logger.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { requestLogger } from '../../src/middleware/requestLogger.js';
import { AppError } from '../../src/utils/AppError.js';
import { mapPrismaError } from '../../src/utils/prismaErrors.js';

describe('error logging and request tracing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redacts embedded PostgreSQL credentials from log strings', () => {
    const raw =
      'connect failed for postgresql://myuser:SuperSecret123@ep-demo.aws.neon.tech/neondb?sslmode=require';
    const sanitized = sanitizeLogString(raw);
    expect(sanitized).not.toContain('myuser');
    expect(sanitized).not.toContain('SuperSecret123');
    expect(sanitized).toContain('postgresql://[REDACTED]@ep-demo.aws.neon.tech/neondb');
  });

  it('preserves original Prisma error cause and logs 500 AppError instances safely in errorHandler', async () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    const prismaError = new Prisma.PrismaClientKnownRequestError(
      'Can`t reach database server at `ep-demo.neon.tech:5432`',
      {
        code: 'P1001',
        clientVersion: '7.10.1',
        meta: { driverAdapterError: { cause: { kind: 'DatabaseNotReachable' } } },
      },
    );

    const mapped = mapPrismaError(prismaError);
    expect(mapped).toBeInstanceOf(AppError);
    expect(mapped?.statusCode).toBe(500);
    expect(mapped?.cause).toBe(prismaError);

    const testApp = express();
    testApp.use(requestLogger);
    testApp.get('/boom', () => {
      throw mapped;
    });
    testApp.use(errorHandler);

    const response = await request(testApp).get('/boom').set('X-Request-Id', 'req-trace-500');

    expect(response.status).toBe(500);
    expect(response.headers['x-request-id']).toBe('req-trace-500');
    expect(response.body).toEqual({
      error: {
        code: 'DATABASE_ERROR',
        message: 'Database operation failed',
      },
    });

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const [logPayload] = errorSpy.mock.calls[0] as [Record<string, unknown>, string];
    expect(logPayload['requestId']).toBe('req-trace-500');
    expect(logPayload['statusCode']).toBe(500);
    expect(logPayload['code']).toBe('DATABASE_ERROR');
    expect(logPayload['err']).toMatchObject({
      code: 'P1001',
      name: 'PrismaClientKnownRequestError',
    });
  });

  it('traces request method, path, status, and duration without logging sensitive headers', async () => {
    const infoSpy = vi.spyOn(logger, 'info').mockImplementation(() => undefined);

    const testApp = express();
    testApp.use(requestLogger);
    testApp.get('/api/v1/events', (_req, res) => {
      res.status(200).json({ ok: true });
    });

    const res = await request(testApp)
      .get('/api/v1/events?page=1')
      .set('Authorization', 'Bearer super-secret-jwt')
      .set('Cookie', 'tixora_refresh_token=secret-refresh-token');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();

    expect(infoSpy).toHaveBeenCalled();
    const serialized = JSON.stringify(infoSpy.mock.calls);
    expect(serialized).not.toContain('super-secret-jwt');
    expect(serialized).not.toContain('secret-refresh-token');
    expect(serialized).toContain('/api/v1/events');
  });
});
