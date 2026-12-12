import type { EventStatus, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { withPrismaErrorMapping } from '../../utils/prismaErrors.js';
import { BOOKING_EVENT_SUMMARY_SELECT } from '../bookings/bookings.repository.js';
import { buildEventOrderBy } from '../events/events.domain.js';
import type {
  AdminBookingsQueryInput,
  AdminEventBookingsQueryInput,
  AdminEventsQueryInput,
} from './admin.schema.js';

export const ADMIN_EVENT_LIST_SELECT = {
  id: true,
  code: true,
  name: true,
  venue: true,
  category: true,
  eventDateTime: true,
  ticketPricePaise: true,
  totalSeats: true,
  availableSeats: true,
  status: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const ADMIN_BOOKING_CUSTOMER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

export const ADMIN_BOOKING_INCLUDE = {
  event: {
    select: BOOKING_EVENT_SUMMARY_SELECT,
  },
  user: {
    select: ADMIN_BOOKING_CUSTOMER_SELECT,
  },
} as const;

export type AdminBookingWithRelationsRecord = Prisma.BookingGetPayload<{
  include: typeof ADMIN_BOOKING_INCLUDE;
}>;

export type AdminEventListRecord = Prisma.EventGetPayload<{
  select: typeof ADMIN_EVENT_LIST_SELECT;
}>;

export async function fetchAdminDashboardAggregates() {
  return withPrismaErrorMapping(async () => {
    const [eventsByStatus, archivedEventsCount, bookingsByStatus] = await Promise.all([
      prisma.event.groupBy({
        by: ['status'],
        _count: {
          _all: true,
        },
      }),
      prisma.event.count({
        where: {
          deletedAt: { not: null },
        },
      }),
      prisma.booking.groupBy({
        by: ['status'],
        _count: {
          _all: true,
        },
        _sum: {
          ticketCount: true,
          totalPricePaise: true,
        },
      }),
    ]);

    return {
      eventsByStatus,
      archivedEventsCount,
      bookingsByStatus,
    };
  });
}

export async function findAdminEventsWithBookingSummaries(query: AdminEventsQueryInput) {
  return withPrismaErrorMapping(async () => {
    const where: Prisma.EventWhereInput = {
      ...(query.status !== undefined ? { status: query.status as EventStatus } : {}),
      ...(query.category !== undefined
        ? { category: { equals: query.category, mode: 'insensitive' } }
        : {}),
      ...(query.archived === true
        ? { deletedAt: { not: null } }
        : query.archived === false
          ? { deletedAt: null }
          : {}),
    };

    const [events, totalItems] = await Promise.all([
      prisma.event.findMany({
        where,
        select: ADMIN_EVENT_LIST_SELECT,
        orderBy: buildEventOrderBy(query.sortBy, query.sortOrder),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.event.count({ where }),
    ]);

    const eventIds = events.map((event) => event.id);
    const bookingGroups =
      eventIds.length === 0
        ? []
        : await prisma.booking.groupBy({
            by: ['eventId', 'status'],
            where: {
              eventId: { in: eventIds },
            },
            _count: {
              _all: true,
            },
            _sum: {
              ticketCount: true,
              totalPricePaise: true,
            },
          });

    return {
      events,
      totalItems,
      bookingGroups,
    };
  });
}

export async function findAdminBookings(query: AdminBookingsQueryInput) {
  return withPrismaErrorMapping(async () => {
    const createdAtFilter: Prisma.DateTimeFilter = {
      ...(query.dateFrom !== undefined ? { gte: query.dateFrom } : {}),
      ...(query.dateTo !== undefined ? { lte: query.dateTo } : {}),
    };

    const where: Prisma.BookingWhereInput = {
      ...(query.status !== undefined ? { status: query.status } : {}),
      ...(query.eventId !== undefined ? { eventId: query.eventId } : {}),
      ...(query.dateFrom !== undefined || query.dateTo !== undefined
        ? { createdAt: createdAtFilter }
        : {}),
    };

    const [bookings, totalItems] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: ADMIN_BOOKING_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.booking.count({ where }),
    ]);

    return {
      bookings,
      totalItems,
    };
  });
}

export async function findAdminEventBookingReport(
  eventId: string,
  query: AdminEventBookingsQueryInput,
) {
  return withPrismaErrorMapping(async () => {
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: ADMIN_EVENT_LIST_SELECT,
    });

    if (!event) {
      return null;
    }

    const where: Prisma.BookingWhereInput = {
      eventId,
      ...(query.status !== undefined ? { status: query.status } : {}),
    };

    const [bookings, totalItems, bookingGroups] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: {
          user: {
            select: ADMIN_BOOKING_CUSTOMER_SELECT,
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.booking.count({ where }),
      prisma.booking.groupBy({
        by: ['status'],
        where: { eventId },
        _count: {
          _all: true,
        },
        _sum: {
          ticketCount: true,
          totalPricePaise: true,
        },
      }),
    ]);

    return {
      event,
      bookings,
      totalItems,
      bookingGroups,
    };
  });
}
