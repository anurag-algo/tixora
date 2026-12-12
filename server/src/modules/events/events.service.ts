import { randomBytes } from 'node:crypto';
import type { Event, EventStatus } from '@prisma/client';
import { createEventRecord } from './events.repository.js';
import type { CreateEventInput } from './events.schema.js';

export interface PublicEventDto {
  id: string;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDateTime: string;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  status: EventStatus;
  createdById: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function generateEventCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = randomBytes(4).toString('hex').toUpperCase();
  return `EVT-${year}-${suffix}`;
}

export function toPublicEventDto(event: Event): PublicEventDto {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    eventDateTime: event.eventDateTime.toISOString(),
    ticketPrice: Number(event.ticketPricePaise),
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    status: event.status,
    createdById: event.createdById,
    deletedAt: event.deletedAt ? event.deletedAt.toISOString() : null,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export async function createEvent(
  input: CreateEventInput,
  createdById: string,
): Promise<PublicEventDto> {
  const event = await createEventRecord({
    code: input.code ?? generateEventCode(),
    name: input.name,
    description: input.description,
    venue: input.venue,
    category: input.category,
    eventDateTime: input.eventDateTime,
    ticketPricePaise: BigInt(input.ticketPrice),
    totalSeats: input.totalSeats,
    createdById,
  });

  return toPublicEventDto(event);
}
