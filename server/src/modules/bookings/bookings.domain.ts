import { randomBytes } from 'node:crypto';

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
