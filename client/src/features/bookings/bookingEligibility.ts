import type { BookingDetails } from '../../types/booking';

export function hasBookingEventStarted(booking: BookingDetails): boolean {
  const eventTimestamp = Date.parse(booking.event.eventDateTime);
  return !Number.isNaN(eventTimestamp) && eventTimestamp <= Date.now();
}

export function isBookingCancellable(booking: BookingDetails): boolean {
  return booking.status === 'CONFIRMED' && !hasBookingEventStarted(booking);
}

export function isPastConfirmedBooking(booking: BookingDetails): boolean {
  return booking.status === 'CONFIRMED' && hasBookingEventStarted(booking);
}
