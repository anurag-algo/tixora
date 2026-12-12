import { EventStatus } from '@prisma/client';
import { buildPaginationMetadata, type PaginationMetadata } from '../../utils/pagination.js';
import { summarizeBookingStatusGroups, type BookingStatusGroupRow } from './admin.domain.js';
import * as adminRepository from './admin.repository.js';
import type { AdminEventsQueryInput } from './admin.schema.js';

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

export interface AdminEventBookingSummaryDto {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  confirmedTickets: number;
  cancelledTickets: number;
  confirmedBookingValuePaise: string;
}

export interface AdminEventListItemDto {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  eventDateTime: string;
  ticketPrice: string;
  totalSeats: number;
  availableSeats: number;
  status: EventStatus;
  isArchived: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  bookingSummary: AdminEventBookingSummaryDto;
}

export interface PaginatedAdminEventsResponse {
  events: AdminEventListItemDto[];
  pagination: PaginationMetadata;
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

export async function listAdminEvents(
  query: AdminEventsQueryInput,
): Promise<PaginatedAdminEventsResponse> {
  const { events, totalItems, bookingGroups } =
    await adminRepository.findAdminEventsWithBookingSummaries(query);

  const groupsByEventId = new Map<string, BookingStatusGroupRow[]>();
  for (const group of bookingGroups) {
    const existing = groupsByEventId.get(group.eventId);
    if (existing) {
      existing.push(group);
    } else {
      groupsByEventId.set(group.eventId, [group]);
    }
  }

  const mappedEvents: AdminEventListItemDto[] = events.map((event) => {
    const summary = summarizeBookingStatusGroups(groupsByEventId.get(event.id) ?? []);
    return {
      id: event.id,
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      eventDateTime: event.eventDateTime.toISOString(),
      ticketPrice: event.ticketPricePaise.toString(),
      totalSeats: event.totalSeats,
      availableSeats: event.availableSeats,
      status: event.status,
      isArchived: event.deletedAt !== null,
      deletedAt: event.deletedAt ? event.deletedAt.toISOString() : null,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
      bookingSummary: {
        totalBookings: summary.totalBookings,
        confirmedBookings: summary.confirmedBookings,
        cancelledBookings: summary.cancelledBookings,
        confirmedTickets: summary.confirmedTickets,
        cancelledTickets: summary.cancelledTickets,
        confirmedBookingValuePaise: summary.confirmedBookingValuePaise.toString(),
      },
    };
  });

  return {
    events: mappedEvents,
    pagination: buildPaginationMetadata(query.page, query.limit, totalItems),
  };
}
