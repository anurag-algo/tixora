import { BookingStatus, EventStatus, type Event, type Prisma } from '@prisma/client';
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

export interface UpdateEventRecordInput {
  code?: string;
  name?: string;
  description?: string;
  venue?: string;
  category?: string;
  eventDateTime?: Date;
  ticketPricePaise?: bigint;
  totalSeats?: number;
}

export type UpdateEventResult =
  | { status: 'not_found' }
  | { status: 'insufficient_capacity' }
  | { status: 'updated'; event: Event };

interface LockedEventRow {
  id: string;
  totalSeats: number;
  availableSeats: number;
  deletedAt: Date | null;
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

export async function updateEventWithCapacityLock(
  eventId: string,
  data: UpdateEventRecordInput,
): Promise<UpdateEventResult> {
  return withPrismaErrorMapping(
    () =>
      prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<LockedEventRow[]>`
          SELECT
            id,
            total_seats AS "totalSeats",
            available_seats AS "availableSeats",
            deleted_at AS "deletedAt"
          FROM events
          WHERE id = ${eventId}
          FOR UPDATE
        `;

        const existing = rows[0];
        if (!existing || existing.deletedAt !== null) {
          return { status: 'not_found' };
        }

        const updateData: Prisma.EventUpdateInput = {
          ...(data.code !== undefined ? { code: data.code } : {}),
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.venue !== undefined ? { venue: data.venue } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.eventDateTime !== undefined ? { eventDateTime: data.eventDateTime } : {}),
          ...(data.ticketPricePaise !== undefined
            ? { ticketPricePaise: data.ticketPricePaise }
            : {}),
        };

        if (data.totalSeats !== undefined) {
          const aggregate = await tx.booking.aggregate({
            where: {
              eventId,
              status: BookingStatus.CONFIRMED,
            },
            _sum: {
              ticketCount: true,
            },
          });

          const confirmedTickets = aggregate._sum.ticketCount ?? 0;
          if (data.totalSeats < confirmedTickets) {
            return { status: 'insufficient_capacity' };
          }

          updateData.totalSeats = data.totalSeats;
          updateData.availableSeats = data.totalSeats - confirmedTickets;
        }

        const updatedEvent = await tx.event.update({
          where: { id: eventId },
          data: updateData,
        });

        return { status: 'updated', event: updatedEvent };
      }),
    {
      uniqueConflictMessage: EVENT_CODE_CONFLICT_MESSAGE,
      uniqueConflictCode: EVENT_CODE_CONFLICT_CODE,
    },
  );
}
