import pino from 'pino';
import { env } from '../config/env.js';

const POSTGRES_CREDENTIAL_PATTERN = /\b(postgres(?:ql)?):\/\/([^@\s/]+)@/gi;

export function sanitizeLogString(value: string): string {
  return value.replace(POSTGRES_CREDENTIAL_PATTERN, '$1://[REDACTED]@');
}

export interface SerializedSafeError {
  name: string;
  message: string;
  code?: string;
  meta?: unknown;
  stack?: string;
  cause?: SerializedSafeError;
}

export function serializeSafeError(error: unknown, depth = 0): SerializedSafeError {
  if (error instanceof Error) {
    const candidate = error as Error & { code?: unknown; meta?: unknown; cause?: unknown };
    const result: SerializedSafeError = {
      name: candidate.name,
      message: sanitizeLogString(candidate.message),
      ...(typeof candidate.code === 'string' ? { code: candidate.code } : {}),
      ...(candidate.meta !== undefined ? { meta: candidate.meta } : {}),
      ...(candidate.stack ? { stack: sanitizeLogString(candidate.stack) } : {}),
    };

    if (candidate.cause !== undefined && depth < 2) {
      result.cause = serializeSafeError(candidate.cause, depth + 1);
    }

    return result;
  }

  return {
    name: typeof error,
    message: sanitizeLogString(String(error)),
  };
}

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : 'info',
  base: { service: 'tixora-api', env: env.NODE_ENV },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.accessToken',
      '*.refreshToken',
      '*.DATABASE_URL',
      '*.DIRECT_DATABASE_URL',
      '*.DATABASE_URL_UNPOOLED',
      '*.JWT_ACCESS_SECRET',
    ],
    censor: '[REDACTED]',
  },
});
