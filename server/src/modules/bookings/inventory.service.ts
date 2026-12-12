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

async function assertEventCanFulfillBooking(
  tx: Prisma.TransactionClient,
  lockedEvent: LockedBookableEventRow | null,
  ticketCount: number,
): Promise<LockedBookableEventRow> {
  if (!lockedEvent || lockedEvent.deletedAt !== null) {
    throw new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
  }

  if (lockedEvent.status !== EventStatus.PUBLISHED) {
    throw new AppError('Event is not open for booking', 409, 'EVENT_NOT_BOOKABLE');
  }

  if (lockedEvent.hasStarted) {
    throw new AppError('Event has already started', 409, 'EVENT_ALREADY_STARTED');
  }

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

  if (lockedEvent.availableSeats < ticketCount) {
    throw new AppError('Insufficient tickets available', 409, 'INSUFFICIENT_SEATS');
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
  const validEvent = await assertEventCanFulfillBooking(tx, lockedRow, ticketCount);

  await tx.event.update({
    where: { id: validEvent.id },
    data: {
      availableSeats: validEvent.availableSeats - ticketCount,
    },
  });

  return {
    id: validEvent.id,
    code: validEvent.code,
    name: validEvent.name,
    venue: validEvent.venue,
    category: validEvent.category,
    eventDateTime: validEvent.eventDateTime,
    ticketPricePaise: validEvent.ticketPricePaise,
    status: validEvent.status,
  };
}

/**
 * Lock the target event row (`FOR UPDATE`) and decrement available seats in one step.
 */
export async function reserveEventTickets(
  tx: Prisma.TransactionClient,
  eventId: string,
  ticketCount: number,
): Promise<ReservedEventSnapshot> {
  const lockedRow = await lockEventForBooking(tx, eventId);
  return reserveLockedEventTickets(tx, lockedRow, ticketCount);
}
