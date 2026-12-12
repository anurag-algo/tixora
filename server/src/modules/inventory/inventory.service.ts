import { BookingStatus, EventStatus, type Prisma } from '@prisma/client';
import { AppError } from '../../utils/AppError.js';
import { isEventInventoryConsistent } from '../events/events.domain.js';

export interface ReservedEventSnapshot {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  eventDateTime: Date;
  ticketPricePaise: bigint;
  status: EventStatus;
}

export interface LockedBookableEventRow {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  status: EventStatus;
  eventDateTime: Date;
  ticketPricePaise: bigint;
  totalSeats: number;
  availableSeats: number;
  deletedAt: Date | null;
  hasStarted: boolean;
}

/**
 * Acquire a row-level `FOR UPDATE` lock on the target event inside the caller's transaction.
 */
export async function lockEventForBooking(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<LockedBookableEventRow | null> {
  const rows = await tx.$queryRaw<LockedBookableEventRow[]>`
    SELECT
      id,
      code,
      name,
      venue,
      category,
      status,
      event_date_time AS "eventDateTime",
      ticket_price_paise AS "ticketPricePaise",
      total_seats AS "totalSeats",
      available_seats AS "availableSeats",
      deleted_at AS "deletedAt",
      (event_date_time <= (NOW() AT TIME ZONE 'UTC')) AS "hasStarted"
    FROM events
    WHERE id = ${eventId}
    FOR UPDATE
  `;

  return rows[0] ?? null;
}

async function assertLockedEventInventoryConsistent(
  tx: Prisma.TransactionClient,
  lockedEvent: LockedBookableEventRow,
): Promise<number> {
  const confirmedAggregate = await tx.booking.aggregate({
    where: {
      eventId: lockedEvent.id,
      status: BookingStatus.CONFIRMED,
    },
    _sum: {
      ticketCount: true,
    },
  });
  const confirmedTickets = confirmedAggregate._sum.ticketCount ?? 0;

  if (
    !isEventInventoryConsistent(
      lockedEvent.totalSeats,
      lockedEvent.availableSeats,
      confirmedTickets,
    )
  ) {
    throw new AppError('Event inventory invariant violated', 409, 'INVENTORY_INVARIANT_VIOLATION');
  }

  return confirmedTickets;
}

function assertActiveEventRow(lockedEvent: LockedBookableEventRow | null): LockedBookableEventRow {
  if (!lockedEvent || lockedEvent.deletedAt !== null) {
    throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
  }

  return lockedEvent;
}

/**
 * Validate a pre-locked event row against DB time and inventory invariant, then decrement seats
 * atomically using the caller's transaction client.
 */
export async function reserveLockedEventTickets(
  tx: Prisma.TransactionClient,
  lockedRow: LockedBookableEventRow | null,
  ticketCount: number,
): Promise<ReservedEventSnapshot> {
  const activeEvent = assertActiveEventRow(lockedRow);

  if (activeEvent.status !== EventStatus.PUBLISHED) {
    throw new AppError('Event is not open for booking', 409, 'EVENT_NOT_BOOKABLE');
  }

  if (activeEvent.hasStarted) {
    throw new AppError('Event has already started', 409, 'EVENT_ALREADY_STARTED');
  }

  await assertLockedEventInventoryConsistent(tx, activeEvent);

  if (activeEvent.availableSeats < ticketCount) {
    throw new AppError('Insufficient tickets available', 409, 'INSUFFICIENT_SEATS');
  }

  await tx.event.update({
    where: { id: activeEvent.id },
    data: {
      availableSeats: activeEvent.availableSeats - ticketCount,
    },
  });

  return {
    id: activeEvent.id,
    code: activeEvent.code,
    name: activeEvent.name,
    venue: activeEvent.venue,
    category: activeEvent.category,
    eventDateTime: activeEvent.eventDateTime,
    ticketPricePaise: activeEvent.ticketPricePaise,
    status: activeEvent.status,
  };
}

/**
 * Validate a pre-locked event row against DB start time and inventory invariant, then restore
 * cancelled tickets atomically using the caller's transaction client.
 */
export async function releaseLockedEventTickets(
  tx: Prisma.TransactionClient,
  lockedRow: LockedBookableEventRow | null,
  ticketCount: number,
): Promise<void> {
  const activeEvent = assertActiveEventRow(lockedRow);

  if (activeEvent.hasStarted) {
    throw new AppError(
      'Cannot cancel booking after event has started',
      409,
      'EVENT_ALREADY_STARTED',
    );
  }

  await assertLockedEventInventoryConsistent(tx, activeEvent);

  const restoredAvailableSeats = activeEvent.availableSeats + ticketCount;
  if (restoredAvailableSeats > activeEvent.totalSeats) {
    throw new AppError('Event inventory invariant violated', 409, 'INVENTORY_INVARIANT_VIOLATION');
  }

  await tx.event.update({
    where: { id: activeEvent.id },
    data: {
      availableSeats: restoredAvailableSeats,
    },
  });
}
