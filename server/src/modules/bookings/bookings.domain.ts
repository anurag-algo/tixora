import { createHash, randomBytes } from 'node:crypto';
import { AppError } from '../../utils/AppError.js';

const MAX_IDEMPOTENCY_KEY_LENGTH = 255;

/**
 * Generate a collision-resistant human-readable booking reference.
 */
export function generateBookingReference(now = new Date()): string {
  const year = now.getUTCFullYear();
  const suffix = randomBytes(4).toString('hex').toUpperCase();
  return `BKG-${year}-${suffix}`;
}

/**
 * Calculate total booking price in integer paise using BigInt arithmetic.
 */
export function calculateBookingTotalPricePaise(
  unitPricePaise: bigint,
  ticketCount: number,
): bigint {
  return unitPricePaise * BigInt(ticketCount);
}

/**
 * Compute deterministic SHA-256 fingerprint for booking request idempotency comparison.
 */
export function computeBookingRequestHash(eventId: string, ticketCount: number): string {
  const canonicalPayload = JSON.stringify({
    method: 'POST',
    route: '/api/v1/events/:id/book',
    eventId,
    ticketCount,
  });

  return createHash('sha256').update(canonicalPayload).digest('hex');
}

/**
 * Validate and normalize an optional `Idempotency-Key` request header.
 */
export function parseIdempotencyKeyHeader(
  rawHeader: string | string[] | undefined,
): string | undefined {
  if (rawHeader === undefined) {
    return undefined;
  }

  if (Array.isArray(rawHeader)) {
    throw new AppError('Multiple Idempotency-Key headers are not allowed', 400, 'VALIDATION_ERROR');
  }

  const normalized = rawHeader.trim();
  if (normalized.length === 0 || normalized.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    throw new AppError(
      `Idempotency-Key header must be between 1 and ${MAX_IDEMPOTENCY_KEY_LENGTH} characters`,
      400,
      'VALIDATION_ERROR',
    );
  }

  return normalized;
}
