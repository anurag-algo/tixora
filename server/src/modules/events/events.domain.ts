import { EventStatus, type Prisma } from '@prisma/client';

export const ALLOWED_STATUS_TRANSITIONS: Record<EventStatus, ReadonlyArray<EventStatus>> = {
  [EventStatus.DRAFT]: [EventStatus.PUBLISHED, EventStatus.CANCELLED],
  [EventStatus.PUBLISHED]: [EventStatus.CANCELLED, EventStatus.COMPLETED],
  [EventStatus.CANCELLED]: [],
  [EventStatus.COMPLETED]: [],
};

export type EventSortField = 'eventDateTime' | 'ticketPrice' | 'name' | 'createdAt';
export type SortDirection = 'asc' | 'desc';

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

/**
 * Map allowlisted public/admin sort parameters to Prisma orderBy with deterministic secondary id sort.
 */
export function buildEventOrderBy(
  sortBy: EventSortField = 'eventDateTime',
  sortOrder: SortDirection = 'asc',
): Prisma.EventOrderByWithRelationInput[] {
  switch (sortBy) {
    case 'ticketPrice':
      return [{ ticketPricePaise: sortOrder }, { id: 'asc' }];
    case 'name':
      return [{ name: sortOrder }, { id: 'asc' }];
    case 'createdAt':
      return [{ createdAt: sortOrder }, { id: 'asc' }];
    case 'eventDateTime':
    default:
      return [{ eventDateTime: sortOrder }, { id: 'asc' }];
  }
}
