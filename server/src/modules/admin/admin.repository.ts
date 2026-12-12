import { prisma } from '../../lib/prisma.js';
import { withPrismaErrorMapping } from '../../utils/prismaErrors.js';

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
