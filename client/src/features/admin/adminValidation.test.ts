import { describe, expect, it } from 'vitest';
import {
  addEventSeatsFormSchema,
  adminEventFormSchema,
  updateEventCapacityFormSchema,
} from './adminValidation';

describe('adminValidation Zod schemas', () => {
  it('validates event creation/update inputs and converts INR to integer paise cleanly', () => {
    const valid = adminEventFormSchema.safeParse({
      code: ' evt-2028-indie ',
      name: 'Mumbai Jazz Nights',
      description: 'An unforgettable evening of jazz fusion under the open sky.',
      venue: 'NCPA · Mumbai',
      category: 'Concerts',
      eventDateTimeLocal: '2028-12-20T19:30',
      priceRupees: '1499.50',
      totalSeats: 250,
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.code).toBe('EVT-2028-INDIE');
    }

    const pastDate = adminEventFormSchema.safeParse({
      name: 'Old Event',
      description: 'Valid description length for testing.',
      venue: 'Mumbai',
      category: 'Concerts',
      eventDateTimeLocal: '2020-01-01T10:00',
      priceRupees: '500',
      totalSeats: 100,
    });
    expect(pastDate.success).toBe(false);

    const invalidPrice = adminEventFormSchema.safeParse({
      name: 'Bad Price Event',
      description: 'Valid description length for testing.',
      venue: 'Mumbai',
      category: 'Concerts',
      eventDateTimeLocal: '2028-12-20T19:30',
      priceRupees: '-100',
      totalSeats: 100,
    });
    expect(invalidPrice.success).toBe(false);
  });

  it('validates positive seat increments and total capacity integers', () => {
    expect(addEventSeatsFormSchema.safeParse({ additionalSeats: 50 }).success).toBe(true);
    expect(addEventSeatsFormSchema.safeParse({ additionalSeats: 0 }).success).toBe(false);
    expect(updateEventCapacityFormSchema.safeParse({ totalSeats: 300 }).success).toBe(true);
    expect(updateEventCapacityFormSchema.safeParse({ totalSeats: 0 }).success).toBe(false);
  });
});
