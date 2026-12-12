import { EventStatus } from '@prisma/client';
import { z } from 'zod';

export const eventCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z0-9-]{3,40}$/,
    'Event code must be 3-40 uppercase alphanumeric or hyphen characters',
  );

export const futureDateTimeSchema = z.coerce
  .date()
  .refine((date) => !Number.isNaN(date.getTime()) && date.getTime() > Date.now(), {
    message: 'Event date and time must be in the future',
  });

export const ticketPriceSchema = z
  .number()
  .int('Ticket price must be an integer in paise')
  .min(0, 'Ticket price cannot be negative')
  .max(Number.MAX_SAFE_INTEGER, 'Ticket price exceeds maximum supported value');

export const MAX_EVENT_SEATS = 1_000_000;

export const totalSeatsSchema = z
  .number()
  .int('Total seats must be an integer')
  .min(1, 'Total seats must be at least 1')
  .max(MAX_EVENT_SEATS, 'Total seats exceeds maximum supported capacity');

export const addEventSeatsSchema = z.object({
  additionalSeats: z
    .number()
    .int('Additional seats must be an integer')
    .min(1, 'Additional seats must be at least 1')
    .max(MAX_EVENT_SEATS, 'Additional seats exceeds maximum supported capacity'),
});

export const updateEventCapacitySchema = z.object({
  totalSeats: totalSeatsSchema,
});

export const createEventSchema = z.object({
  code: eventCodeSchema.optional(),
  name: z
    .string()
    .trim()
    .min(3, 'Event name must be at least 3 characters')
    .max(150, 'Event name must be at most 150 characters'),
  description: z
    .string()
    .trim()
    .min(10, 'Event description must be at least 10 characters')
    .max(5000, 'Event description must be at most 5000 characters'),
  venue: z
    .string()
    .trim()
    .min(2, 'Venue must be at least 2 characters')
    .max(200, 'Venue must be at most 200 characters'),
  category: z
    .string()
    .trim()
    .min(2, 'Category must be at least 2 characters')
    .max(80, 'Category must be at most 80 characters'),
  eventDateTime: futureDateTimeSchema,
  ticketPrice: ticketPriceSchema,
  totalSeats: totalSeatsSchema,
});

export const eventIdParamsSchema = z.object({
  id: z.string().uuid('Invalid event ID format'),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field is required',
  });

export const updateEventStatusSchema = z.object({
  status: z.enum([
    EventStatus.DRAFT,
    EventStatus.PUBLISHED,
    EventStatus.CANCELLED,
    EventStatus.COMPLETED,
  ]),
});

const optionalTrimmedString = z
  .string()
  .trim()
  .min(1, 'Filter value cannot be empty')
  .max(200)
  .optional();

const optionalBigIntPaiseQuery = z
  .string()
  .trim()
  .regex(/^\d+$/, 'Price must be a non-negative integer in paise')
  .transform((value) => BigInt(value))
  .optional();

const optionalDateQuery = z
  .string()
  .trim()
  .min(1, 'Date filter cannot be empty')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date format')
  .transform((value) => new Date(value))
  .optional();

export const eventSortBySchema = z
  .enum(['eventDateTime', 'ticketPrice', 'name'])
  .default('eventDateTime');

export const eventSortOrderSchema = z
  .enum(['asc', 'desc', 'ASC', 'DESC'])
  .default('asc')
  .transform((value) => value.toLowerCase() as 'asc' | 'desc');

export const listEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit must be at most 100')
    .default(10),
  sortBy: eventSortBySchema,
  sortOrder: eventSortOrderSchema,
});

export const searchEventsQuerySchema = listEventsQuerySchema
  .extend({
    q: optionalTrimmedString,
    name: optionalTrimmedString,
    venue: optionalTrimmedString,
    category: optionalTrimmedString,
    dateFrom: optionalDateQuery,
    dateTo: optionalDateQuery,
    minPrice: optionalBigIntPaiseQuery,
    maxPrice: optionalBigIntPaiseQuery,
  })
  .refine(
    (data) =>
      data.minPrice === undefined || data.maxPrice === undefined || data.minPrice <= data.maxPrice,
    {
      message: 'minPrice cannot be greater than maxPrice',
      path: ['minPrice'],
    },
  )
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

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type UpdateEventStatusInput = z.infer<typeof updateEventStatusSchema>;
export type AddEventSeatsInput = z.infer<typeof addEventSeatsSchema>;
export type UpdateEventCapacityInput = z.infer<typeof updateEventCapacitySchema>;
export type ListEventsQueryInput = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQueryInput = z.infer<typeof searchEventsQuerySchema>;
