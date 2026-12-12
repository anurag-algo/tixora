import type { EventStatus, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { withPrismaErrorMapping } from '../../utils/prismaErrors.js';
import { buildEventOrderBy } from '../events/events.domain.js';
import type { AdminEventsQueryInput } from './admin.schema.js';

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
