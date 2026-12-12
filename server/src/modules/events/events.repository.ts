import { BookingStatus, EventStatus, type Event, type Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import {
  withPrismaErrorMapping,
  type PrismaErrorMappingOptions,
} from '../../utils/prismaErrors.js';
import { withDeadlockRetry } from '../../utils/transactionRetry.js';
import {
  addEventSeatsCapacity,
  lockEventForBooking,
  setLockedEventTotalCapacity,
  type LockedBookableEventRow,
} from '../inventory/inventory.service.js';
import {
  buildEventOrderBy,
  isEventInventoryConsistent,
  isValidStatusTransition,
  type EventSortField,
  type SortDirection,
} from './events.domain.js';

export const EVENT_CODE_CONFLICT_MESSAGE = 'An event with this code already exists';
export const EVENT_CODE_CONFLICT_CODE = 'EVENT_CODE_ALREADY_EXISTS';

export interface CreateEventRecordInput {
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDateTime: Date;
  ticketPricePaise: bigint;
  totalSeats: number;
  createdById: string;
}

export interface UpdateEventRecordInput {
  code?: string;
  name?: string;
  description?: string;
  venue?: string;
  category?: string;
  eventDateTime?: Date;
  ticketPricePaise?: bigint;
  totalSeats?: number;
}

export type UpdateEventResult =
  | { status: 'not_found' }
  | { status: 'insufficient_capacity' }
  | { status: 'updated'; event: Event };

export type TransitionEventStatusResult =
  | { status: 'not_found' }
  | { status: 'invalid_transition'; from: EventStatus; to: EventStatus }
  | { status: 'past_date' }
  | { status: 'inventory_violation' }
  | { status: 'updated'; event: Event };

export type ArchiveEventResult =
  | { status: 'not_found' }
  | { status: 'has_confirmed_bookings' }
  | { status: 'archived'; event: Event };

export interface LockedEventRow {
  id: string;
  status: EventStatus;
  eventDateTime: Date;
  totalSeats: number;
  availableSeats: number;
  deletedAt: Date | null;
}

export const PUBLIC_DISCOVERY_EVENT_SELECT = {
  id: true,
  code: true,
  name: true,
  description: true,
  venue: true,
  category: true,
  eventDateTime: true,
  ticketPricePaise: true,
  totalSeats: true,
  availableSeats: true,
  status: true,
} as const;

export type PublicDiscoveryEventRecord = Prisma.EventGetPayload<{
  select: typeof PUBLIC_DISCOVERY_EVENT_SELECT;
}>;

export interface FindPublishedEventsInput {
  page: number;
  limit: number;
  sortBy?: EventSortField;
  sortOrder?: SortDirection;
}

export interface FindPublishedEventsResult {
  events: PublicDiscoveryEventRecord[];
  totalItems: number;
}

async function lockActiveEventForUpdate(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<LockedEventRow | null> {
  const rows = await tx.$queryRaw<LockedEventRow[]>`
    SELECT
      id,
      status,
      event_date_time AS "eventDateTime",
      total_seats AS "totalSeats",
      available_seats AS "availableSeats",
      deleted_at AS "deletedAt"
    FROM events
    WHERE id = ${eventId}
    FOR UPDATE
  `;

  const row = rows[0];
  if (!row || row.deletedAt !== null) {
    return null;
  }
  return row;
}

async function withLockedActiveEvent<T>(
  eventId: string,
  operation: (tx: Prisma.TransactionClient, existing: LockedEventRow) => Promise<T>,
  errorOptions?: PrismaErrorMappingOptions,
): Promise<T | { status: 'not_found' }> {
  return withPrismaErrorMapping(
    () =>
      prisma.$transaction(async (tx) => {
        const existing = await lockActiveEventForUpdate(tx, eventId);
        if (!existing) {
          return { status: 'not_found' } as const;
        }
        return operation(tx, existing);
      }),
    errorOptions,
  );
}

async function sumConfirmedBookingTickets(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<number> {
  const aggregate = await tx.booking.aggregate({
    where: {
      eventId,
      status: BookingStatus.CONFIRMED,
    },
    _sum: {
      ticketCount: true,
    },
  });

  return aggregate._sum.ticketCount ?? 0;
}

export async function createEventRecord(data: CreateEventRecordInput): Promise<Event> {
  return withPrismaErrorMapping(
    () =>
      prisma.event.create({
        data: {
          code: data.code,
          name: data.name,
          description: data.description,
          venue: data.venue,
          category: data.category,
          eventDateTime: data.eventDateTime,
          ticketPricePaise: data.ticketPricePaise,
          totalSeats: data.totalSeats,
          availableSeats: data.totalSeats,
          status: EventStatus.DRAFT,
          createdById: data.createdById,
        },
      }),
    {
      uniqueConflictMessage: EVENT_CODE_CONFLICT_MESSAGE,
      uniqueConflictCode: EVENT_CODE_CONFLICT_CODE,
    },
  );
}

export async function updateEventWithCapacityLock(
  eventId: string,
  data: UpdateEventRecordInput,
): Promise<UpdateEventResult> {
  return withLockedActiveEvent(
    eventId,
    async (tx) => {
      const updateData: Prisma.EventUpdateInput = {
        ...(data.code !== undefined ? { code: data.code } : {}),
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.venue !== undefined ? { venue: data.venue } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.eventDateTime !== undefined ? { eventDateTime: data.eventDateTime } : {}),
        ...(data.ticketPricePaise !== undefined ? { ticketPricePaise: data.ticketPricePaise } : {}),
      };

      if (data.totalSeats !== undefined) {
        const confirmedTickets = await sumConfirmedBookingTickets(tx, eventId);
        if (data.totalSeats < confirmedTickets) {
          return { status: 'insufficient_capacity' };
        }

        updateData.totalSeats = data.totalSeats;
        updateData.availableSeats = data.totalSeats - confirmedTickets;
      }

      const updatedEvent = await tx.event.update({
        where: { id: eventId },
        data: updateData,
      });

      return { status: 'updated', event: updatedEvent };
    },
    {
      uniqueConflictMessage: EVENT_CODE_CONFLICT_MESSAGE,
      uniqueConflictCode: EVENT_CODE_CONFLICT_CODE,
    },
  );
}

export async function transitionEventStatus(
  eventId: string,
  nextStatus: EventStatus,
): Promise<TransitionEventStatusResult> {
  return withLockedActiveEvent(eventId, async (tx, existing) => {
    if (!isValidStatusTransition(existing.status, nextStatus)) {
      return { status: 'invalid_transition', from: existing.status, to: nextStatus };
    }

    const confirmedTickets = await sumConfirmedBookingTickets(tx, eventId);
    if (
      !isEventInventoryConsistent(existing.totalSeats, existing.availableSeats, confirmedTickets)
    ) {
      return { status: 'inventory_violation' };
    }

    if (nextStatus === EventStatus.PUBLISHED && existing.eventDateTime.getTime() <= Date.now()) {
      return { status: 'past_date' };
    }

    const updatedEvent = await tx.event.update({
      where: { id: eventId },
      data: { status: nextStatus },
    });

    return { status: 'updated', event: updatedEvent };
  });
}

export async function archiveEventRecord(eventId: string): Promise<ArchiveEventResult> {
  return withLockedActiveEvent(eventId, async (tx) => {
    const confirmedTickets = await sumConfirmedBookingTickets(tx, eventId);
    if (confirmedTickets > 0) {
      return { status: 'has_confirmed_bookings' };
    }

    const archivedEvent = await tx.event.update({
      where: { id: eventId },
      data: { deletedAt: new Date() },
    });

    return { status: 'archived', event: archivedEvent };
  });
}

const PUBLISHED_ACTIVE_EVENT_WHERE: Prisma.EventWhereInput = {
  status: EventStatus.PUBLISHED,
  deletedAt: null,
};

export function buildBasePublicEventWhere(now = new Date()): Prisma.EventWhereInput {
  return {
    ...PUBLISHED_ACTIVE_EVENT_WHERE,
    eventDateTime: {
      gt: now,
    },
  };
}

export async function findPublishedUpcomingEvents({
  page,
  limit,
  sortBy = 'eventDateTime',
  sortOrder = 'asc',
  extraWhere,
}: FindPublishedEventsInput & {
  extraWhere?: Prisma.EventWhereInput[];
}): Promise<FindPublishedEventsResult> {
  return withPrismaErrorMapping(async () => {
    const baseWhere = buildBasePublicEventWhere();
    const where: Prisma.EventWhereInput =
      extraWhere && extraWhere.length > 0 ? { AND: [baseWhere, ...extraWhere] } : baseWhere;

    const [events, totalItems] = await Promise.all([
      prisma.event.findMany({
        where,
        select: PUBLIC_DISCOVERY_EVENT_SELECT,
        orderBy: buildEventOrderBy(sortBy, sortOrder),
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.event.count({ where }),
    ]);

    return { events, totalItems };
  });
}

export async function findPublishedEventById(
  eventId: string,
): Promise<PublicDiscoveryEventRecord | null> {
  return withPrismaErrorMapping(() =>
    prisma.event.findFirst({
      where: {
        id: eventId,
        ...PUBLISHED_ACTIVE_EVENT_WHERE,
      },
      select: PUBLIC_DISCOVERY_EVENT_SELECT,
    }),
  );
}

export async function runLockedEventInventoryMutation<T>(
  eventId: string,
  operation: (
    tx: Prisma.TransactionClient,
    lockedEvent: LockedBookableEventRow | null,
  ) => Promise<T>,
): Promise<T> {
  return withPrismaErrorMapping(() =>
    withDeadlockRetry(() =>
      prisma.$transaction(async (tx) => {
        const lockedEvent = await lockEventForBooking(tx, eventId);
        return operation(tx, lockedEvent);
      }),
    ),
  );
}

export async function addEventSeatsWithLock(
  eventId: string,
  additionalSeats: number,
): Promise<Event> {
  return runLockedEventInventoryMutation(eventId, (tx, lockedEvent) =>
    addEventSeatsCapacity(tx, lockedEvent, additionalSeats),
  );
}

export async function setEventCapacityWithLock(
  eventId: string,
  totalSeats: number,
): Promise<Event> {
  return runLockedEventInventoryMutation(eventId, (tx, lockedEvent) =>
    setLockedEventTotalCapacity(tx, lockedEvent, totalSeats),
  );
}
