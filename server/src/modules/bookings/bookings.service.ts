import { BookingStatus, type EventStatus } from '@prisma/client';
import { calculateBookingTotalPricePaise, generateBookingReference } from './bookings.domain.js';
import {
  createBookingRecord,
  runBookingTransaction,
  type BookingWithEventRecord,
} from './bookings.repository.js';
import { reserveEventTickets } from './inventory.service.js';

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

export async function createBooking(
  userId: string,
  eventId: string,
  ticketCount: number,
): Promise<BookingDetailsDto> {
  const booking = await runBookingTransaction(async (tx) => {
    const reservedEvent = await reserveEventTickets(tx, eventId, ticketCount);
    const unitPricePaise = reservedEvent.ticketPricePaise;
    const totalPricePaise = calculateBookingTotalPricePaise(unitPricePaise, ticketCount);

    return createBookingRecord(tx, {
      bookingReference: generateBookingReference(),
      eventId,
      userId,
      ticketCount,
      unitPricePaise,
      totalPricePaise,
      status: BookingStatus.CONFIRMED,
    });
  });

  return toBookingDetailsDto(booking);
}
