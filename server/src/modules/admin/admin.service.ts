import { EventStatus } from '@prisma/client';
import { summarizeBookingStatusGroups } from './admin.domain.js';
import * as adminRepository from './admin.repository.js';

export interface AdminDashboardDto {
  events: {
    total: number;
    active: number;
    archived: number;
    byStatus: Record<EventStatus, number>;
  };
  bookings: {
    total: number;
    confirmed: number;
    cancelled: number;
  };
  tickets: {
    totalSold: number;
  };
  bookingValue: {
    totalPaise: string;
  };
}

export async function getAdminDashboard(): Promise<AdminDashboardDto> {
  const { eventsByStatus, archivedEventsCount, bookingsByStatus } =
    await adminRepository.fetchAdminDashboardAggregates();

  const byStatus: Record<EventStatus, number> = {
    [EventStatus.DRAFT]: 0,
    [EventStatus.PUBLISHED]: 0,
    [EventStatus.CANCELLED]: 0,
    [EventStatus.COMPLETED]: 0,
  };

  let totalEvents = 0;
  for (const row of eventsByStatus) {
    byStatus[row.status] = row._count._all;
    totalEvents += row._count._all;
  }

  const bookingSummary = summarizeBookingStatusGroups(bookingsByStatus);

  return {
    events: {
      total: totalEvents,
      active: totalEvents - archivedEventsCount,
      archived: archivedEventsCount,
      byStatus,
    },
    bookings: {
      total: bookingSummary.totalBookings,
      confirmed: bookingSummary.confirmedBookings,
      cancelled: bookingSummary.cancelledBookings,
    },
    tickets: {
      totalSold: bookingSummary.confirmedTickets,
    },
    bookingValue: {
      totalPaise: bookingSummary.confirmedBookingValuePaise.toString(),
    },
  };
}
