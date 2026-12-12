import { BookingStatus, type EventStatus, type Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { assertResourceAccess, type ResourceAccessActor } from '../../utils/authorization.js';
import { buildPaginationMetadata, type PaginationMetadata } from '../../utils/pagination.js';
import {
  calculateBookingTotalPricePaise,
  computeBookingRequestHash,
  generateBookingReference,
} from './bookings.domain.js';
import * as bookingsRepository from './bookings.repository.js';
import type { BookingWithEventRecord } from './bookings.repository.js';
import type { ListMyBookingsQueryInput } from './bookings.schema.js';
import {
  lockEventForBooking,
  releaseLockedEventTickets,
  reserveLockedEventTickets,
} from '../inventory/inventory.service.js';

export interface BookingEventSummaryDto {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  eventDateTime: string;
  status: EventStatus;
}

export interface BookingDetailsDto {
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
}

export interface CreateBookingResult {
  booking: BookingDetailsDto;
  replayed: boolean;
}

export interface PaginatedBookingsResponse {
  bookings: BookingDetailsDto[];
  pagination: PaginationMetadata;
}

export function toBookingEventSummaryDto(
  event: BookingWithEventRecord['event'],
): BookingEventSummaryDto {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    eventDateTime: event.eventDateTime.toISOString(),
    status: event.status,
  };
}

export function toBookingDetailsDto(booking: BookingWithEventRecord): BookingDetailsDto {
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
  };
}

async function resolveExistingIdempotency(
  client: Prisma.TransactionClient | typeof prisma,
  userId: string,
  idempotencyKey: string | undefined,
  requestHash: string | undefined,
): Promise<CreateBookingResult | null> {
  if (idempotencyKey === undefined || requestHash === undefined) {
    return null;
  }

  const existingRecord = await bookingsRepository.findIdempotencyRecord(
    client,
    userId,
    idempotencyKey,
  );
  if (!existingRecord) {
    return null;
  }

  if (existingRecord.requestHash !== requestHash) {
    throw new AppError(
      'Idempotency key has already been used for a different request',
      409,
      'IDEMPOTENCY_KEY_CONFLICT',
    );
  }

  return {
    booking: toBookingDetailsDto(existingRecord.booking),
    replayed: true,
  };
}

export async function createBooking(
  userId: string,
  eventId: string,
  ticketCount: number,
  idempotencyKey?: string,
): Promise<CreateBookingResult> {
  const requestHash =
    idempotencyKey !== undefined ? computeBookingRequestHash(eventId, ticketCount) : undefined;

  return bookingsRepository.runWithMappedPrismaErrors(async () => {
    try {
      return await bookingsRepository.runBookingTransaction(async (tx) => {
        // Acquire the event row lock first so concurrent requests preserve lock ordering.
        const lockedEvent = await lockEventForBooking(tx, eventId);

        const existingResult = await resolveExistingIdempotency(
          tx,
          userId,
          idempotencyKey,
          requestHash,
        );
        if (existingResult) {
          return existingResult;
        }

        const reservedEvent = await reserveLockedEventTickets(tx, lockedEvent, ticketCount);
        const unitPricePaise = reservedEvent.ticketPricePaise;
        const totalPricePaise = calculateBookingTotalPricePaise(unitPricePaise, ticketCount);

        const booking = await bookingsRepository.createBookingRecord(tx, {
          bookingReference: generateBookingReference(),
          eventId,
          userId,
          ticketCount,
          unitPricePaise,
          totalPricePaise,
          status: BookingStatus.CONFIRMED,
        });

        if (idempotencyKey !== undefined && requestHash !== undefined) {
          await bookingsRepository.createIdempotencyRecord(tx, {
            userId,
            key: idempotencyKey,
            requestHash,
            bookingId: booking.id,
          });
        }

        return {
          booking: toBookingDetailsDto(booking),
          replayed: false,
        };
      });
    } catch (error) {
      if (bookingsRepository.isUniqueConstraintError(error)) {
        const conflictResult = await resolveExistingIdempotency(
          prisma,
          userId,
          idempotencyKey,
          requestHash,
        );
        if (conflictResult) {
          return conflictResult;
        }
      }

      throw error;
    }
  });
}

export async function listMyBookings(
  userId: string,
  query: ListMyBookingsQueryInput,
): Promise<PaginatedBookingsResponse> {
  const { bookings, totalItems } = await bookingsRepository.findUserBookings({
    userId,
    page: query.page,
    limit: query.limit,
    status: query.status,
  });

  return {
    bookings: bookings.map(toBookingDetailsDto),
    pagination: buildPaginationMetadata(query.page, query.limit, totalItems),
  };
}

export async function getBookingById(
  bookingId: string,
  actor: ResourceAccessActor,
): Promise<BookingDetailsDto> {
  const booking = await bookingsRepository.findBookingById(bookingId);
  if (!booking) {
    throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  }

  assertResourceAccess({
    actor,
    ownerId: booking.userId,
    allowAdmin: true,
  });

  return toBookingDetailsDto(booking);
}

export async function cancelBooking(
  bookingId: string,
  actor: ResourceAccessActor,
): Promise<BookingDetailsDto> {
  const targetBooking = await bookingsRepository.findBookingCancelTarget(bookingId);
  if (!targetBooking) {
    throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  }

  assertResourceAccess({
    actor,
    ownerId: targetBooking.userId,
    allowAdmin: true,
  });

  const cancelledBooking = await bookingsRepository.runWithMappedPrismaErrors(() =>
    bookingsRepository.runBookingTransaction(async (tx) => {
      // Lock the Event row BEFORE locking the Booking row to prevent lock-inversion deadlocks.
      const lockedEvent = await lockEventForBooking(tx, targetBooking.eventId);
      const lockedBooking = await bookingsRepository.lockBookingForUpdate(tx, bookingId);

      if (!lockedBooking) {
        throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
      }

      assertResourceAccess({
        actor,
        ownerId: lockedBooking.userId,
        allowAdmin: true,
      });

      if (lockedBooking.status !== BookingStatus.CONFIRMED) {
        throw new AppError('Booking is already cancelled', 409, 'BOOKING_ALREADY_CANCELLED');
      }

      await releaseLockedEventTickets(tx, lockedEvent, lockedBooking.ticketCount);

      return bookingsRepository.markBookingCancelledRecord(tx, bookingId);
    }),
  );

  return toBookingDetailsDto(cancelledBooking);
}
