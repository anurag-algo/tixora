import { Prisma } from '@prisma/client';

export interface DeadlockRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
}

const DEFAULT_MAX_DEADLOCK_RETRIES = 3;
const DEFAULT_RETRY_DELAY_MS = 15;
const RETRYABLE_SQL_STATES = new Set(['40P01', '40001']);

function extractErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }

  const record = error as { code?: unknown; cause?: unknown };
  if (typeof record.code === 'string') {
    return record.code;
  }

  if (record.cause && typeof record.cause === 'object') {
    const causeCode = (record.cause as { code?: unknown }).code;
    if (typeof causeCode === 'string') {
      return causeCode;
    }
  }

  return undefined;
}

function isRetryableTransactionError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
    return true;
  }

  const code = extractErrorCode(error);
  return code !== undefined && RETRYABLE_SQL_STATES.has(code);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Execute a database transaction operation with bounded retries on PostgreSQL deadlocks (`40P01`)
 * or serialization conflicts (`40001` / `P2034`).
 */
export async function withDeadlockRetry<T>(
  operation: () => Promise<T>,
  options: DeadlockRetryOptions = {},
): Promise<T> {
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_DEADLOCK_RETRIES;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isRetryableTransactionError(error) || attempt >= maxRetries) {
        throw error;
      }

      await sleep(baseDelayMs * (attempt + 1));
    }
  }
}
