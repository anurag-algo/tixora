import { EventStatus } from '@prisma/client';
import { z } from 'zod';

export const adminEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit must be at most 100')
    .default(10),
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

export type AdminEventsQueryInput = z.infer<typeof adminEventsQuerySchema>;
