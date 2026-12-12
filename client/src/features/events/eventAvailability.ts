import type { PublicDiscoveryEvent } from '../../types/event';

export const LOW_SEATS_THRESHOLD = 20;
export const MAX_TICKETS_PER_BOOKING = 10;

export interface EventBookingAvailability {
  isBookable: boolean;
  badgeLabel: string;
  badgeClasses: string;
  statusText: string;
  statusTextClass: string;
  unavailableReason: string | null;
}

/**
 * Derives consistent customer-facing booking availability status from published event fields.
 */
export function getEventBookingAvailability(event: PublicDiscoveryEvent): EventBookingAvailability {
  const eventTimestamp = Date.parse(event.eventDateTime);
  const hasStarted = !Number.isNaN(eventTimestamp) && eventTimestamp <= Date.now();
  const isSoldOut = event.availableSeats <= 0;
  const isPublished = event.status === 'PUBLISHED';

  if (!isPublished) {
    return {
      isBookable: false,
      badgeLabel: 'Unavailable',
      badgeClasses: 'bg-light-inverse-surface text-light-inverse-on-surface',
      statusText: 'Unavailable',
      statusTextClass: 'text-light-error',
      unavailableReason: 'This event is currently not open for ticket booking.',
    };
  }

  if (hasStarted) {
    return {
      isBookable: false,
      badgeLabel: 'Event Started',
      badgeClasses: 'bg-light-inverse-surface text-light-inverse-on-surface',
      statusText: 'Event Started',
      statusTextClass: 'text-light-error',
      unavailableReason: 'Booking has closed because this event has already started.',
    };
  }

  if (isSoldOut) {
    return {
      isBookable: false,
      badgeLabel: 'Sold Out',
      badgeClasses: 'bg-light-inverse-surface text-light-inverse-on-surface',
      statusText: 'Sold Out',
      statusTextClass: 'text-light-error',
      unavailableReason: 'All tickets for this event have been booked.',
    };
  }

  if (event.availableSeats <= LOW_SEATS_THRESHOLD) {
    return {
      isBookable: true,
      badgeLabel: 'Selling Fast',
      badgeClasses: 'bg-accent text-on-accent',
      statusText: `Only ${event.availableSeats} seats left`,
      statusTextClass: 'text-accent',
      unavailableReason: null,
    };
  }

  return {
    isBookable: true,
    badgeLabel: 'Tickets Available',
    badgeClasses: 'bg-light-secondary-container text-light-on-secondary-container',
    statusText: 'Tickets available',
    statusTextClass: 'text-success',
    unavailableReason: null,
  };
}
