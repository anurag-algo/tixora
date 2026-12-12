import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../../src/utils/AppError.js';
import { withDeadlockRetry } from '../../src/utils/transactionRetry.js';

describe('withDeadlockRetry', () => {
  it('retries transient PostgreSQL deadlock errors (40P01) up to the bounded limit and succeeds', async () => {
    const deadlockError = Object.assign(new Error('deadlock detected'), { code: '40P01' });
    const nestedCauseDeadlock = Object.assign(new Error('driver wrapper error'), {
      cause: { code: '40P01' },
    });
    const prismaWriteConflict = new Prisma.PrismaClientKnownRequestError('write conflict', {
      code: 'P2034',
      clientVersion: '7.10.1',
    });

    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(deadlockError)
      .mockRejectedValueOnce(nestedCauseDeadlock)
      .mockRejectedValueOnce(prismaWriteConflict)
      .mockResolvedValueOnce('ok');

    const result = await withDeadlockRetry(operation, { maxRetries: 3, baseDelayMs: 1 });

    expect(result).toBe('ok');
    expect(operation).toHaveBeenCalledTimes(4);
  });

  it('rethrows after exceeding bounded retries and does not retry non-deadlock AppErrors', async () => {
    const serializationError = Object.assign(new Error('could not serialize access'), {
      code: '40001',
    });
    const alwaysFails = vi.fn<() => Promise<string>>().mockRejectedValue(serializationError);

    await expect(withDeadlockRetry(alwaysFails, { maxRetries: 2, baseDelayMs: 1 })).rejects.toThrow(
      'could not serialize access',
    );
    expect(alwaysFails).toHaveBeenCalledTimes(3);

    const appErrorOp = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(new AppError('Insufficient seats', 409, 'INSUFFICIENT_SEATS'));

    await expect(withDeadlockRetry(appErrorOp, { maxRetries: 3, baseDelayMs: 1 })).rejects.toThrow(
      'Insufficient seats',
    );
    expect(appErrorOp).toHaveBeenCalledTimes(1);
  });
});
