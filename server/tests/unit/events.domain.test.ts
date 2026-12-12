import { EventStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  buildEventOrderBy,
  isEventInventoryConsistent,
  isValidStatusTransition,
} from '../../src/modules/events/events.domain.js';

describe('events.domain', () => {
  it('validates allowed and disallowed event status transitions', () => {
    expect(isValidStatusTransition(EventStatus.DRAFT, EventStatus.PUBLISHED)).toBe(true);
    expect(isValidStatusTransition(EventStatus.DRAFT, EventStatus.CANCELLED)).toBe(true);
    expect(isValidStatusTransition(EventStatus.PUBLISHED, EventStatus.CANCELLED)).toBe(true);
    expect(isValidStatusTransition(EventStatus.PUBLISHED, EventStatus.COMPLETED)).toBe(true);

    expect(isValidStatusTransition(EventStatus.CANCELLED, EventStatus.PUBLISHED)).toBe(false);
    expect(isValidStatusTransition(EventStatus.COMPLETED, EventStatus.PUBLISHED)).toBe(false);
    expect(isValidStatusTransition(EventStatus.PUBLISHED, EventStatus.DRAFT)).toBe(false);
    expect(isValidStatusTransition(EventStatus.DRAFT, EventStatus.COMPLETED)).toBe(false);
  });

  it('validates totalSeats = availableSeats + confirmedBookingTickets invariant', () => {
    expect(isEventInventoryConsistent(100, 75, 25)).toBe(true);
    expect(isEventInventoryConsistent(100, 100, 0)).toBe(true);

    expect(isEventInventoryConsistent(0, 0, 0)).toBe(false);
    expect(isEventInventoryConsistent(100, -1, 101)).toBe(false);
    expect(isEventInventoryConsistent(100, 80, 25)).toBe(false);
  });

  it('maps allowlisted sort fields to deterministic Prisma orderBy clauses', () => {
    expect(buildEventOrderBy()).toEqual([{ eventDateTime: 'asc' }, { id: 'asc' }]);
    expect(buildEventOrderBy('ticketPrice', 'desc')).toEqual([
      { ticketPricePaise: 'desc' },
      { id: 'asc' },
    ]);
    expect(buildEventOrderBy('name', 'asc')).toEqual([{ name: 'asc' }, { id: 'asc' }]);
    expect(buildEventOrderBy('createdAt', 'desc')).toEqual([{ createdAt: 'desc' }, { id: 'asc' }]);
  });
});
