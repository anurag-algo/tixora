import { BookingStatus, EventStatus, type Event, type Prisma } from '@prisma/client';
import { AppError } from '../../utils/AppError.js';
import { isEventInventoryConsistent } from '../events/events.domain.js';

const DEFAULT_MAX_EVENT_CAPACITY = 1_000_000;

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

export async function getConfirmedBookingTicketsCount(
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<number> {
  const confirmedAggregate = await tx.booking.aggregate({
    where: {
      eventId,
      status: BookingStatus.CONFIRMED,
    },
    _sum: {
      ticketCount: true,
    },
  });

  return confirmedAggregate._sum.ticketCount ?? 0;
}

async function assertLockedEventInventoryConsistent(
  tx: Prisma.TransactionClient,
  lockedEvent: LockedBookableEventRow,
): Promise<number> {
  const confirmedTickets = await getConfirmedBookingTicketsCount(tx, lockedEvent.id);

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

function assertPositiveInteger(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new AppError(`${fieldName} must be a positive integer`, 400, 'VALIDATION_ERROR');
  }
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
  assertPositiveInteger(ticketCount, 'ticketCount');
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
  assertPositiveInteger(ticketCount, 'ticketCount');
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

function assertEventCapacityModifiable(activeEvent: LockedBookableEventRow): void {
  if (
    activeEvent.status === EventStatus.CANCELLED ||
    activeEvent.status === EventStatus.COMPLETED
  ) {
    throw new AppError(
      `Cannot modify seat capacity for a ${activeEvent.status} event`,
      409,
      'EVENT_NOT_MODIFIABLE',
    );
  }
}

/**
 * Increase both `totalSeats` and `availableSeats` equally on a pre-locked active event using
 * the caller's transaction client.
 */
export async function addEventSeatsCapacity(
  tx: Prisma.TransactionClient,
  lockedRow: LockedBookableEventRow | null,
  additionalSeats: number,
  maxCapacity = DEFAULT_MAX_EVENT_CAPACITY,
): Promise<Event> {
  assertPositiveInteger(additionalSeats, 'additionalSeats');
  const activeEvent = assertActiveEventRow(lockedRow);
  assertEventCapacityModifiable(activeEvent);
  await assertLockedEventInventoryConsistent(tx, activeEvent);

  const nextTotalSeats = activeEvent.totalSeats + additionalSeats;
  if (nextTotalSeats > maxCapacity) {
    throw new AppError(
      `Total event seats cannot exceed ${maxCapacity}`,
      400,
      'MAX_CAPACITY_EXCEEDED',
    );
  }

  return tx.event.update({
    where: { id: activeEvent.id },
    data: {
      totalSeats: nextTotalSeats,
      availableSeats: activeEvent.availableSeats + additionalSeats,
    },
  });
}

/**
 * Set a new `totalSeats` capacity on a pre-locked active event and recalculate `availableSeats`
 * from confirmed bookings using the caller's transaction client.
 */
export async function setLockedEventTotalCapacity(
  tx: Prisma.TransactionClient,
  lockedRow: LockedBookableEventRow | null,
  newTotalSeats: number,
  options: { checkModifiableStatus?: boolean } = {},
): Promise<Event> {
  assertPositiveInteger(newTotalSeats, 'totalSeats');
  const activeEvent = assertActiveEventRow(lockedRow);
  if (options.checkModifiableStatus ?? true) {
    assertEventCapacityModifiable(activeEvent);
  }
  const confirmedTickets = await assertLockedEventInventoryConsistent(tx, activeEvent);

  if (newTotalSeats < confirmedTickets) {
    throw new AppError(
      'Total seats cannot be less than confirmed booked tickets',
      409,
      'INSUFFICIENT_CAPACITY',
    );
  }

  return tx.event.update({
    where: { id: activeEvent.id },
    data: {
      totalSeats: newTotalSeats,
      availableSeats: newTotalSeats - confirmedTickets,
    },
  });
}
