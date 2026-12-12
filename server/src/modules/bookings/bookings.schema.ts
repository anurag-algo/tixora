import { BookingStatus } from '@prisma/client';
import { z } from 'zod';

export const bookingIdParamsSchema = z.object({
  id: z.string().uuid('Invalid booking ID format'),
});

export const createBookingSchema = z.object({
  ticketCount: z
    .number()
    .int('Ticket count must be an integer')
    .min(1, 'Ticket count must be at least 1')
    .max(10, 'Ticket count cannot exceed 10'),
});

export const listMyBookingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit must be at most 100')
    .default(10),
  status: z.enum([BookingStatus.CONFIRMED, BookingStatus.CANCELLED]).optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ListMyBookingsQueryInput = z.infer<typeof listMyBookingsQuerySchema>;
