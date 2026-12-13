import { z } from 'zod';
import type { EventStatus } from '../../types/event';
import { rupeesInputToPaiseString } from '../../utils/currency';

export const MAX_EVENT_SEATS = 1_000_000;

export const ALLOWED_ADMIN_STATUS_TRANSITIONS: Record<EventStatus, readonly EventStatus[]> = {
  DRAFT: ['PUBLISHED', 'CANCELLED'],
  PUBLISHED: ['CANCELLED', 'COMPLETED'],
  CANCELLED: [],
  COMPLETED: [],
};

const optionalEventCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(
    (value) => value.length === 0 || /^[A-Z0-9-]{3,40}$/.test(value),
    'Event code must be 3-40 uppercase alphanumeric or hyphen characters',
  )
  .optional();

const futureLocalDateTimeSchema = z
  .string()
  .trim()
  .min(1, 'Event date & time is required')
  .refine((value) => {
    const timestamp = Date.parse(value);
    return !Number.isNaN(timestamp) && timestamp > Date.now();
  }, 'Event date & time must be in the future');

const rupeePriceSchema = z
  .string()
  .trim()
  .min(1, 'Ticket price is required')
  .refine(
    (value) => rupeesInputToPaiseString(value) !== null,
    'Enter a valid non-negative INR price (up to 2 decimal places)',
  );

export const adminEventFormSchema = z.object({
  code: optionalEventCodeSchema,
  name: z
    .string()
    .trim()
    .min(3, 'Event name must be at least 3 characters')
    .max(150, 'Event name must be at most 150 characters'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(5000, 'Description must be at most 5000 characters'),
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
  eventDateTimeLocal: futureLocalDateTimeSchema,
  priceRupees: rupeePriceSchema,
  totalSeats: z.coerce
    .number()
    .int('Total seats must be a whole number')
    .min(1, 'Total seats must be at least 1')
    .max(MAX_EVENT_SEATS, 'Total seats exceeds supported capacity'),
});

export const adminEventEditFormSchema = adminEventFormSchema.extend({
  description: z
    .string()
    .trim()
    .refine(
      (value) => value.length === 0 || (value.length >= 10 && value.length <= 5000),
      'Description must be between 10 and 5000 characters when provided',
    ),
});

export const addEventSeatsFormSchema = z.object({
  additionalSeats: z.coerce
    .number()
    .int('Additional seats must be a whole number')
    .min(1, 'Additional seats must be at least 1')
    .max(MAX_EVENT_SEATS, 'Additional seats exceeds supported capacity'),
});

export const updateEventCapacityFormSchema = z.object({
  totalSeats: z.coerce
    .number()
    .int('Total seats must be a whole number')
    .min(1, 'Total seats must be at least 1')
    .max(MAX_EVENT_SEATS, 'Total seats exceeds supported capacity'),
});

export function paiseToRupeesInput(paiseInput: string | number): string {
  const paise = BigInt(String(paiseInput));
  const whole = paise / 100n;
  const remainder = Number(paise % 100n);
  return remainder === 0
    ? whole.toString()
    : `${whole.toString()}.${String(remainder).padStart(2, '0')}`;
}

export function isoToLocalDateTimeInput(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  const offsetMs = parsed.getTimezoneOffset() * 60_000;
  return new Date(parsed.getTime() - offsetMs).toISOString().slice(0, 16);
}

export type AdminEventFormValues = z.infer<typeof adminEventFormSchema>;
export type AdminEventEditFormValues = z.infer<typeof adminEventEditFormSchema>;
export type AddEventSeatsFormValues = z.infer<typeof addEventSeatsFormSchema>;
export type UpdateEventCapacityFormValues = z.infer<typeof updateEventCapacityFormSchema>;
