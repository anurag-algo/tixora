import { describe, expect, it } from 'vitest';
import {
  calculateBookingTotalPricePaise,
  generateBookingReference,
} from '../../src/modules/bookings/bookings.domain.js';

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
});
