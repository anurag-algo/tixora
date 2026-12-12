import { z } from 'zod';

export const bookingEventIdParamsSchema = z.object({
  id: z.string().uuid('Invalid event ID format'),
});

export const createBookingSchema = z.object({
  ticketCount: z
    .number()
    .int('Ticket count must be an integer')
    .min(1, 'Ticket count must be at least 1')
    .max(10, 'Ticket count cannot exceed 10'),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
