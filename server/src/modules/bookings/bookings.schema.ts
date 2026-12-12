import { BookingStatus } from '@prisma/client';
import { z } from 'zod';
import { paginationQueryFields } from '../../utils/pagination.js';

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
  ...paginationQueryFields,
  status: z.enum([BookingStatus.CONFIRMED, BookingStatus.CANCELLED]).optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ListMyBookingsQueryInput = z.infer<typeof listMyBookingsQuerySchema>;
