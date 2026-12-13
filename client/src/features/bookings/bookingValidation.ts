import { z } from 'zod';

export const MIN_BOOKING_TICKETS = 1;
export const MAX_BOOKING_TICKETS = 10;

export const bookingTicketCountSchema = z.object({
  ticketCount: z.coerce
    .number()
    .int('Ticket count must be a whole number')
    .min(MIN_BOOKING_TICKETS, `Ticket count must be at least ${MIN_BOOKING_TICKETS}`)
    .max(MAX_BOOKING_TICKETS, `Ticket count cannot exceed ${MAX_BOOKING_TICKETS}`),
});

export function parseInitialBookingQuantity(rawQuantity: string | null): number {
  if (!rawQuantity) {
    return 1;
  }

  const parsed = Number.parseInt(rawQuantity, 10);
  if (!Number.isInteger(parsed) || parsed < MIN_BOOKING_TICKETS) {
    return MIN_BOOKING_TICKETS;
  }

  return Math.min(MAX_BOOKING_TICKETS, parsed);
}
