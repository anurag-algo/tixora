import { EventStatus } from '@prisma/client';
import { z } from 'zod';
import { paginationQueryFields } from '../../utils/pagination.js';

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

export type AdminEventsQueryInput = z.infer<typeof adminEventsQuerySchema>;
