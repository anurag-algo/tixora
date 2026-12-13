import type { EventStatus, PaginationMetadata } from './event';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  eventDateTime: string;
  status: EventStatus;
}

export interface BookingDetails {
  id: string;
  bookingReference: string;
  eventId: string;
  userId: string;
  ticketCount: number;
  unitPrice: string;
  totalPrice: string;
  status: BookingStatus;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  event: BookingEventSummary;
}

export interface PaginatedBookingsData {
  bookings: BookingDetails[];
  pagination: PaginationMetadata;
}

export interface ListMyBookingsParams {
  page?: number;
  limit?: number;
  status?: BookingStatus;
}
