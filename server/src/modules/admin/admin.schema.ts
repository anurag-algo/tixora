import { BookingStatus, EventStatus } from '@prisma/client';
import { z } from 'zod';
import { paginationQueryFields } from '../../utils/pagination.js';

const optionalDateQuery = z
  .string()
  .trim()
  .min(1, 'Date filter cannot be empty')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date format')
  .transform((value) => new Date(value))
  .optional();

export const adminEventsQuerySchema = z.object({
  ...paginationQueryFields,
  status: z
    .enum([EventStatus.DRAFT, EventStatus.PUBLISHED, EventStatus.CANCELLED, EventStatus.COMPLETED])
    .optional(),
  category: z.string().trim().min(1, 'Category filter cannot be empty').max(80).optional(),
  archived: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sortBy: z.enum(['eventDateTime', 'ticketPrice', 'name', 'createdAt']).default('createdAt'),
  sortOrder: z
    .enum(['asc', 'desc', 'ASC', 'DESC'])
    .default('desc')
    .transform((value) => value.toLowerCase() as 'asc' | 'desc'),
});

export const adminBookingsQuerySchema = z
  .object({
    ...paginationQueryFields,
    status: z.enum([BookingStatus.CONFIRMED, BookingStatus.CANCELLED]).optional(),
    eventId: z.string().uuid('Invalid event ID format').optional(),
    dateFrom: optionalDateQuery,
    dateTo: optionalDateQuery,
  })
  .refine(
    (data) =>
      data.dateFrom === undefined ||
      data.dateTo === undefined ||
      data.dateFrom.getTime() <= data.dateTo.getTime(),
    {
      message: 'dateFrom cannot be after dateTo',
      path: ['dateFrom'],
    },
  );

export const adminEventBookingsQuerySchema = z.object({
  ...paginationQueryFields,
  status: z.enum([BookingStatus.CONFIRMED, BookingStatus.CANCELLED]).optional(),
});

export type AdminEventsQueryInput = z.infer<typeof adminEventsQuerySchema>;
export type AdminBookingsQueryInput = z.infer<typeof adminBookingsQuerySchema>;
export type AdminEventBookingsQueryInput = z.infer<typeof adminEventBookingsQuerySchema>;
