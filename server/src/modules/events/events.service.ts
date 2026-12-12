import { randomBytes } from 'node:crypto';
import type { Event, EventStatus } from '@prisma/client';
import { AppError } from '../../utils/AppError.js';
import {
  archiveEventRecord,
  createEventRecord,
  transitionEventStatus,
  updateEventWithCapacityLock,
} from './events.repository.js';
import type { CreateEventInput, UpdateEventInput } from './events.schema.js';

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

function createEventNotFoundError(): AppError {
  return new AppError('Event not found', 404, 'EVENT_NOT_FOUND');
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

export async function updateEvent(
  eventId: string,
  input: UpdateEventInput,
): Promise<PublicEventDto> {
  const result = await updateEventWithCapacityLock(eventId, {
    ...(input.code !== undefined ? { code: input.code } : {}),
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.venue !== undefined ? { venue: input.venue } : {}),
    ...(input.category !== undefined ? { category: input.category } : {}),
    ...(input.eventDateTime !== undefined ? { eventDateTime: input.eventDateTime } : {}),
    ...(input.ticketPrice !== undefined ? { ticketPricePaise: BigInt(input.ticketPrice) } : {}),
    ...(input.totalSeats !== undefined ? { totalSeats: input.totalSeats } : {}),
  });

  if (result.status === 'not_found') {
    throw createEventNotFoundError();
  }

  if (result.status === 'insufficient_capacity') {
    throw new AppError(
      'Total seats cannot be less than confirmed booked tickets',
      409,
      'INSUFFICIENT_CAPACITY',
    );
  }

  return toPublicEventDto(result.event);
}

export async function updateEventStatus(
  eventId: string,
  nextStatus: EventStatus,
): Promise<PublicEventDto> {
  const result = await transitionEventStatus(eventId, nextStatus);

  if (result.status === 'not_found') {
    throw createEventNotFoundError();
  }

  if (result.status === 'invalid_transition') {
    throw new AppError(
      `Cannot transition event status from ${result.from} to ${result.to}`,
      409,
      'INVALID_STATUS_TRANSITION',
    );
  }

  if (result.status === 'inventory_violation') {
    throw new AppError('Event inventory invariant violated', 409, 'INVENTORY_INVARIANT_VIOLATION');
  }

  if (result.status === 'past_date') {
    throw new AppError('Cannot publish an event with a past date', 409, 'EVENT_DATE_IN_PAST');
  }

  return toPublicEventDto(result.event);
}

export async function archiveEvent(eventId: string): Promise<PublicEventDto> {
  const result = await archiveEventRecord(eventId);

  if (result.status === 'not_found') {
    throw createEventNotFoundError();
  }

  if (result.status === 'has_confirmed_bookings') {
    throw new AppError(
      'Cannot archive an event with confirmed bookings',
      409,
      'EVENT_HAS_CONFIRMED_BOOKINGS',
    );
  }

  return toPublicEventDto(result.event);
}
