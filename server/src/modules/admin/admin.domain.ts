import { BookingStatus } from '@prisma/client';

export interface BookingStatusGroupRow {
  status: BookingStatus;
  _count: {
    _all: number;
  };
  _sum: {
    ticketCount: number | null;
    totalPricePaise: bigint | null;
  };
}

export interface BookingAggregateSummary {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  confirmedTickets: number;
  cancelledTickets: number;
  confirmedBookingValuePaise: bigint;
}

/**
 * Fold grouped Prisma booking status rows into normalized counts, ticket totals,
 * and confirmed booking value in integer paise.
 */
export function summarizeBookingStatusGroups(
  rows: ReadonlyArray<BookingStatusGroupRow>,
): BookingAggregateSummary {
  let confirmedBookings = 0;
  let cancelledBookings = 0;
  let confirmedTickets = 0;
  let cancelledTickets = 0;
  let confirmedBookingValuePaise = 0n;

  for (const row of rows) {
    if (row.status === BookingStatus.CONFIRMED) {
      confirmedBookings = row._count._all;
      confirmedTickets = row._sum.ticketCount ?? 0;
      confirmedBookingValuePaise = row._sum.totalPricePaise ?? 0n;
    } else if (row.status === BookingStatus.CANCELLED) {
      cancelledBookings = row._count._all;
      cancelledTickets = row._sum.ticketCount ?? 0;
    }
  }

  return {
    totalBookings: confirmedBookings + cancelledBookings,
    confirmedBookings,
    cancelledBookings,
    confirmedTickets,
    cancelledTickets,
    confirmedBookingValuePaise,
  };
}

/**
 * Summarize grouped booking rows keyed by `eventId` in O(N) time.
 */
export function summarizeBookingsByEventId(
  rows: ReadonlyArray<BookingStatusGroupRow & { eventId: string }>,
): Map<string, BookingAggregateSummary> {
  const grouped = new Map<string, BookingStatusGroupRow[]>();
  for (const row of rows) {
    const existing = grouped.get(row.eventId);
    if (existing) {
      existing.push(row);
    } else {
      grouped.set(row.eventId, [row]);
    }
  }

  const summaries = new Map<string, BookingAggregateSummary>();
  for (const [eventId, eventRows] of grouped.entries()) {
    summaries.set(eventId, summarizeBookingStatusGroups(eventRows));
  }

  return summaries;
}
