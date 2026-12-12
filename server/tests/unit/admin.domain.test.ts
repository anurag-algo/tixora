import { BookingStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  summarizeBookingsByEventId,
  summarizeBookingStatusGroups,
} from '../../src/modules/admin/admin.domain.js';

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

  it('groups and summarizes booking rows by eventId cleanly', () => {
    const map = summarizeBookingsByEventId([
      {
        eventId: 'evt-1',
        status: BookingStatus.CONFIRMED,
        _count: { _all: 2 },
        _sum: { ticketCount: 5, totalPricePaise: 500000n },
      },
      {
        eventId: 'evt-1',
        status: BookingStatus.CANCELLED,
        _count: { _all: 1 },
        _sum: { ticketCount: 2, totalPricePaise: 200000n },
      },
      {
        eventId: 'evt-2',
        status: BookingStatus.CONFIRMED,
        _count: { _all: 1 },
        _sum: { ticketCount: 1, totalPricePaise: 100000n },
      },
    ]);

    expect(map.get('evt-1')).toEqual({
      totalBookings: 3,
      confirmedBookings: 2,
      cancelledBookings: 1,
      confirmedTickets: 5,
      cancelledTickets: 2,
      confirmedBookingValuePaise: 500000n,
    });
    expect(map.get('evt-2')?.confirmedTickets).toBe(1);
  });
});
