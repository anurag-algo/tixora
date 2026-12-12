import { EventStatus, type Event } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { withPrismaErrorMapping } from '../../utils/prismaErrors.js';

export const EVENT_CODE_CONFLICT_MESSAGE = 'An event with this code already exists';
export const EVENT_CODE_CONFLICT_CODE = 'EVENT_CODE_ALREADY_EXISTS';

export interface CreateEventRecordInput {
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDateTime: Date;
  ticketPricePaise: bigint;
  totalSeats: number;
  createdById: string;
}

export async function createEventRecord(data: CreateEventRecordInput): Promise<Event> {
  return withPrismaErrorMapping(
    () =>
      prisma.event.create({
        data: {
          code: data.code,
          name: data.name,
          description: data.description,
          venue: data.venue,
          category: data.category,
          eventDateTime: data.eventDateTime,
          ticketPricePaise: data.ticketPricePaise,
          totalSeats: data.totalSeats,
          availableSeats: data.totalSeats,
          status: EventStatus.DRAFT,
          createdById: data.createdById,
        },
      }),
    {
      uniqueConflictMessage: EVENT_CODE_CONFLICT_MESSAGE,
      uniqueConflictCode: EVENT_CODE_CONFLICT_CODE,
    },
  );
}
