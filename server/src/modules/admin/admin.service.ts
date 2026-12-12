import { BookingStatus, EventStatus } from '@prisma/client';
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

  let confirmedBookings = 0;
  let cancelledBookings = 0;
  let totalTicketsSold = 0;
  let totalBookingValuePaise = 0n;

  for (const row of bookingsByStatus) {
    if (row.status === BookingStatus.CONFIRMED) {
      confirmedBookings = row._count._all;
      totalTicketsSold = row._sum.ticketCount ?? 0;
      totalBookingValuePaise = row._sum.totalPricePaise ?? 0n;
    } else if (row.status === BookingStatus.CANCELLED) {
      cancelledBookings = row._count._all;
    }
  }

  return {
    events: {
      total: totalEvents,
      active: totalEvents - archivedEventsCount,
      archived: archivedEventsCount,
      byStatus,
    },
    bookings: {
      total: confirmedBookings + cancelledBookings,
      confirmed: confirmedBookings,
      cancelled: cancelledBookings,
    },
    tickets: {
      totalSold: totalTicketsSold,
    },
    bookingValue: {
      totalPaise: totalBookingValuePaise.toString(),
    },
  };
}
