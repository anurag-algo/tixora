import { BookingStatus, type EventStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';
import {
  calculateBookingTotalPricePaise,
  computeBookingRequestHash,
  generateBookingReference,
} from './bookings.domain.js';
import * as bookingsRepository from './bookings.repository.js';
import type { BookingWithEventRecord } from './bookings.repository.js';
import { lockEventForBooking, reserveLockedEventTickets } from './inventory.service.js';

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
  createdAt: string;
  updatedAt: string;
  event: BookingEventSummaryDto;
}

export interface CreateBookingResult {
  booking: BookingDetailsDto;
  replayed: boolean;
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
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
    event: {
      id: booking.event.id,
      code: booking.event.code,
      name: booking.event.name,
      venue: booking.event.venue,
      category: booking.event.category,
      eventDateTime: booking.event.eventDateTime.toISOString(),
      status: booking.event.status,
    },
  };
}

function resolveIdempotentConflict(
  existingRequestHash: string,
  incomingRequestHash: string,
  existingBooking: BookingWithEventRecord,
): CreateBookingResult {
  if (existingRequestHash !== incomingRequestHash) {
    throw new AppError(
      'Idempotency key has already been used for a different request',
      409,
      'IDEMPOTENCY_KEY_CONFLICT',
    );
  }

  return {
    booking: toBookingDetailsDto(existingBooking),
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
        // Always acquire the event row lock first to preserve lock ordering under concurrency.
        const lockedEvent = await lockEventForBooking(tx, eventId);

        if (idempotencyKey !== undefined && requestHash !== undefined) {
          const existingRecord = await bookingsRepository.findIdempotencyRecord(
            tx,
            userId,
            idempotencyKey,
          );
          if (existingRecord) {
            return resolveIdempotentConflict(
              existingRecord.requestHash,
              requestHash,
              existingRecord.booking,
            );
          }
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
      if (
        idempotencyKey !== undefined &&
        requestHash !== undefined &&
        bookingsRepository.isUniqueConstraintError(error)
      ) {
        const existingRecord = await bookingsRepository.findIdempotencyRecord(
          prisma,
          userId,
          idempotencyKey,
        );
        if (existingRecord) {
          return resolveIdempotentConflict(
            existingRecord.requestHash,
            requestHash,
            existingRecord.booking,
          );
        }
      }

      throw error;
    }
  });
}
