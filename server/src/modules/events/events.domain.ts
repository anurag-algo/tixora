import { EventStatus } from '@prisma/client';

export const ALLOWED_STATUS_TRANSITIONS: Record<EventStatus, ReadonlyArray<EventStatus>> = {
  [EventStatus.DRAFT]: [EventStatus.PUBLISHED, EventStatus.CANCELLED],
  [EventStatus.PUBLISHED]: [EventStatus.CANCELLED, EventStatus.COMPLETED],
  [EventStatus.CANCELLED]: [],
  [EventStatus.COMPLETED]: [],
};

export function isValidStatusTransition(from: EventStatus, to: EventStatus): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

export function isEventInventoryConsistent(
  totalSeats: number,
  availableSeats: number,
  confirmedBookingTickets: number,
): boolean {
  return (
    totalSeats >= 1 &&
    availableSeats >= 0 &&
    totalSeats === availableSeats + confirmedBookingTickets
  );
}
