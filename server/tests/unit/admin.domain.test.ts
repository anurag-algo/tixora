import { BookingStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { summarizeBookingStatusGroups } from '../../src/modules/admin/admin.domain.js';

describe('admin.domain', () => {
  it('summarizes empty booking status groups with zeroed BigInt and integer defaults', () => {
    expect(summarizeBookingStatusGroups([])).toEqual({
      totalBookings: 0,
      confirmedBookings: 0,
      cancelledBookings: 0,
      confirmedTickets: 0,
      cancelledTickets: 0,
      confirmedBookingValuePaise: 0n,
    });
  });

  it('aggregates confirmed and cancelled rows independently including null aggregate sums', () => {
    const summary = summarizeBookingStatusGroups([
      {
        status: BookingStatus.CONFIRMED,
        _count: { _all: 3 },
        _sum: { ticketCount: 8, totalPricePaise: 1200000n },
      },
      {
        status: BookingStatus.CANCELLED,
        _count: { _all: 2 },
        _sum: { ticketCount: 4, totalPricePaise: 600000n },
      },
    ]);

    expect(summary).toEqual({
      totalBookings: 5,
      confirmedBookings: 3,
      cancelledBookings: 2,
      confirmedTickets: 8,
      cancelledTickets: 4,
      confirmedBookingValuePaise: 1200000n,
    });

    const nullSums = summarizeBookingStatusGroups([
      {
        status: BookingStatus.CONFIRMED,
        _count: { _all: 0 },
        _sum: { ticketCount: null, totalPricePaise: null },
      },
    ]);
    expect(nullSums.confirmedTickets).toBe(0);
    expect(nullSums.confirmedBookingValuePaise).toBe(0n);
  });
});
