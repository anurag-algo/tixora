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

interface LockedBookableEventRow {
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
 * Lock the target event row (`FOR UPDATE`), validate booking eligibility and invariant against DB time,
 * and decrement available seats using the caller's transaction client.
 */
export async function reserveEventTickets(
  tx: Prisma.TransactionClient,
  eventId: string,
  ticketCount: number,
): Promise<ReservedEventSnapshot> {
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

  const lockedEvent = rows[0];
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
      eventId,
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

  await tx.event.update({
    where: { id: eventId },
    data: {
      availableSeats: lockedEvent.availableSeats - ticketCount,
    },
  });

  return {
    id: lockedEvent.id,
    code: lockedEvent.code,
    name: lockedEvent.name,
    venue: lockedEvent.venue,
    category: lockedEvent.category,
    eventDateTime: lockedEvent.eventDateTime,
    ticketPricePaise: lockedEvent.ticketPricePaise,
    status: lockedEvent.status,
  };
}
