import { describe, expect, it } from 'vitest';
import {
  calculateBookingTotalPricePaise,
  computeBookingRequestHash,
  generateBookingReference,
  parseIdempotencyKeyHeader,
} from '../../src/modules/bookings/bookings.domain.js';
import { AppError } from '../../src/utils/AppError.js';

describe('bookings.domain', () => {
  it('generates unique uppercase booking references scoped by year', () => {
    const fixedDate = new Date('2026-12-12T10:00:00.000Z');
    const refA = generateBookingReference(fixedDate);
    const refB = generateBookingReference(fixedDate);

    expect(refA).toMatch(/^BKG-2026-[0-9A-F]{8}$/);
    expect(refB).toMatch(/^BKG-2026-[0-9A-F]{8}$/);
    expect(refA).not.toBe(refB);
  });

  it('computes total price in integer paise using exact BigInt multiplication', () => {
    expect(calculateBookingTotalPricePaise(0n, 5)).toBe(0n);
    expect(calculateBookingTotalPricePaise(249950n, 3)).toBe(749850n);
    expect(calculateBookingTotalPricePaise(9_007_199_254_740_991n, 2)).toBe(
      18_014_398_509_481_982n,
    );
  });

  it('computes deterministic SHA-256 request hashes that vary with eventId and ticketCount', () => {
    const hashA1 = computeBookingRequestHash('550e8400-e29b-41d4-a716-446655440000', 2);
    const hashA2 = computeBookingRequestHash('550e8400-e29b-41d4-a716-446655440000', 2);
    const hashDiffQty = computeBookingRequestHash('550e8400-e29b-41d4-a716-446655440000', 3);
    const hashDiffEvt = computeBookingRequestHash('550e8400-e29b-41d4-a716-446655440001', 2);

    expect(hashA1).toHaveLength(64);
    expect(hashA1).toBe(hashA2);
    expect(hashA1).not.toBe(hashDiffQty);
    expect(hashA1).not.toBe(hashDiffEvt);
  });

  it('validates and normalizes Idempotency-Key headers cleanly', () => {
    expect(parseIdempotencyKeyHeader(undefined)).toBeUndefined();
    expect(parseIdempotencyKeyHeader('  req-abc-123  ')).toBe('req-abc-123');

    expect(() => parseIdempotencyKeyHeader('   ')).toThrow(AppError);
    expect(() => parseIdempotencyKeyHeader('x'.repeat(256))).toThrow(AppError);
    expect(() => parseIdempotencyKeyHeader(['k1', 'k2'])).toThrow(AppError);
  });
});
