import { BookingStatus, EventStatus, type Role } from '@prisma/client';
import { AppError } from '../../utils/AppError.js';
import { buildPaginationMetadata, type PaginationMetadata } from '../../utils/pagination.js';
import {
  toBookingEventSummaryDto,
  type BookingEventSummaryDto,
} from '../bookings/bookings.service.js';
import { summarizeBookingsByEventId, summarizeBookingStatusGroups } from './admin.domain.js';
import * as adminRepository from './admin.repository.js';
import type { AdminBookingWithRelationsRecord } from './admin.repository.js';
import type {
  AdminBookingsQueryInput,
  AdminEventBookingsQueryInput,
  AdminEventsQueryInput,
} from './admin.schema.js';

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

export interface AdminBookingCustomerSummaryDto {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AdminBookingListItemDto {
  id: string;
  bookingReference: string;
  eventId: string;
  userId: string;
  ticketCount: number;
  unitPrice: string;
  totalPrice: string;
  status: BookingStatus;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  event: BookingEventSummaryDto;
  customer: AdminBookingCustomerSummaryDto;
}

export interface PaginatedAdminBookingsResponse {
  bookings: AdminBookingListItemDto[];
  pagination: PaginationMetadata;
}

export interface AdminEventReportBookingItemDto {
  id: string;
  bookingReference: string;
  eventId: string;
  userId: string;
  ticketCount: number;
  unitPrice: string;
  totalPrice: string;
  status: BookingStatus;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  customer: AdminBookingCustomerSummaryDto;
}

export interface AdminEventBookingReportResponse {
  event: Omit<AdminEventListItemDto, 'bookingSummary'>;
  summary: AdminEventBookingSummaryDto & { filteredTicketTotal: number };
  bookings: AdminEventReportBookingItemDto[];
  pagination: PaginationMetadata;
}

const EMPTY_EVENT_BOOKING_SUMMARY: AdminEventBookingSummaryDto = {
  totalBookings: 0,
  confirmedBookings: 0,
  cancelledBookings: 0,
  confirmedTickets: 0,
  cancelledTickets: 0,
  confirmedBookingValuePaise: '0',
};

function toAdminBookingListItemDto(
  booking: AdminBookingWithRelationsRecord,
): AdminBookingListItemDto {
  return {
    id: booking.id,
    bookingReference: booking.bookingReference,
    eventId: booking.eventId,
    userId: booking.userId,
    ticketCount: booking.ticketCount,
    unitPrice: booking.unitPricePaise.toString(),
    totalPrice: booking.totalPricePaise.toString(),
    status: booking.status,
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
    event: toBookingEventSummaryDto(booking.event),
    customer: {
      id: booking.user.id,
      name: booking.user.name,
      email: booking.user.email,
      role: booking.user.role,
    },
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

export async function listAdminEvents(
  query: AdminEventsQueryInput,
): Promise<PaginatedAdminEventsResponse> {
  const { events, totalItems, bookingGroups } =
    await adminRepository.findAdminEventsWithBookingSummaries(query);

  const summaryByEventId = summarizeBookingsByEventId(bookingGroups);

  const mappedEvents: AdminEventListItemDto[] = events.map((event) => {
    const summary = summaryByEventId.get(event.id);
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
      bookingSummary: summary
        ? {
            totalBookings: summary.totalBookings,
            confirmedBookings: summary.confirmedBookings,
            cancelledBookings: summary.cancelledBookings,
            confirmedTickets: summary.confirmedTickets,
            cancelledTickets: summary.cancelledTickets,
            confirmedBookingValuePaise: summary.confirmedBookingValuePaise.toString(),
          }
        : EMPTY_EVENT_BOOKING_SUMMARY,
    };
  });

  return {
    events: mappedEvents,
    pagination: buildPaginationMetadata(query.page, query.limit, totalItems),
  };
}

export async function listAdminBookings(
  query: AdminBookingsQueryInput,
): Promise<PaginatedAdminBookingsResponse> {
  const { bookings, totalItems } = await adminRepository.findAdminBookings(query);

  return {
    bookings: bookings.map(toAdminBookingListItemDto),
    pagination: buildPaginationMetadata(query.page, query.limit, totalItems),
  };
}

export async function getAdminEventBookingReport(
  eventId: string,
  query: AdminEventBookingsQueryInput,
): Promise<AdminEventBookingReportResponse> {
  const report = await adminRepository.findAdminEventBookingReport(eventId, query);
  if (!report) {
    throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
  }

  const summary = summarizeBookingStatusGroups(report.bookingGroups);
  const filteredTicketTotal =
    query.status === BookingStatus.CONFIRMED
      ? summary.confirmedTickets
      : query.status === BookingStatus.CANCELLED
        ? summary.cancelledTickets
        : summary.confirmedTickets + summary.cancelledTickets;

  return {
    event: {
      id: report.event.id,
      code: report.event.code,
      name: report.event.name,
      venue: report.event.venue,
      category: report.event.category,
      eventDateTime: report.event.eventDateTime.toISOString(),
      ticketPrice: report.event.ticketPricePaise.toString(),
      totalSeats: report.event.totalSeats,
      availableSeats: report.event.availableSeats,
      status: report.event.status,
      isArchived: report.event.deletedAt !== null,
      deletedAt: report.event.deletedAt ? report.event.deletedAt.toISOString() : null,
      createdAt: report.event.createdAt.toISOString(),
      updatedAt: report.event.updatedAt.toISOString(),
    },
    summary: {
      totalBookings: summary.totalBookings,
      confirmedBookings: summary.confirmedBookings,
      cancelledBookings: summary.cancelledBookings,
      confirmedTickets: summary.confirmedTickets,
      cancelledTickets: summary.cancelledTickets,
      confirmedBookingValuePaise: summary.confirmedBookingValuePaise.toString(),
      filteredTicketTotal,
    },
    bookings: report.bookings.map((booking) => ({
      id: booking.id,
      bookingReference: booking.bookingReference,
      eventId: booking.eventId,
      userId: booking.userId,
      ticketCount: booking.ticketCount,
      unitPrice: booking.unitPricePaise.toString(),
      totalPrice: booking.totalPricePaise.toString(),
      status: booking.status,
      cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
      createdAt: booking.createdAt.toISOString(),
      updatedAt: booking.updatedAt.toISOString(),
      customer: {
        id: booking.user.id,
        name: booking.user.name,
        email: booking.user.email,
        role: booking.user.role,
      },
    })),
    pagination: buildPaginationMetadata(query.page, query.limit, report.totalItems),
  };
}
