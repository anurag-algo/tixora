import type { BookingEventSummary, BookingStatus } from './booking';
import type { EventStatus, PaginationMetadata, SortOrder } from './event';
import type { UserRole } from './auth';

export interface AdminDashboardMetrics {
  events: {
    total: number;
    active: number;
    archived: number;
    byStatus: Record<EventStatus, number>;
  };
  bookings: {
    total: number;
    confirmed: number;
    cancelled: number;
  };
  tickets: {
    totalSold: number;
  };
  bookingValue: {
    totalPaise: string;
  };
}

export interface AdminEventBookingSummary {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  confirmedTickets: number;
  cancelledTickets: number;
  confirmedBookingValuePaise: string;
}

export interface AdminEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  eventDateTime: string;
  ticketPrice: string;
  totalSeats: number;
  availableSeats: number;
  status: EventStatus;
  isArchived: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminEventListItem extends AdminEventSummary {
  bookingSummary: AdminEventBookingSummary;
}

export interface PaginatedAdminEventsData {
  events: AdminEventListItem[];
  pagination: PaginationMetadata;
}

export interface AdminBookingCustomerSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AdminEventReportBookingItem {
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
  customer: AdminBookingCustomerSummary;
}

export interface AdminBookingListItem extends AdminEventReportBookingItem {
  event: BookingEventSummary;
}

export interface PaginatedAdminBookingsData {
  bookings: AdminBookingListItem[];
  pagination: PaginationMetadata;
}

export interface AdminEventBookingReportData {
  event: AdminEventSummary;
  summary: AdminEventBookingSummary & { filteredTicketTotal: number };
  bookings: AdminEventReportBookingItem[];
  pagination: PaginationMetadata;
}

export type AdminEventSortBy = 'eventDateTime' | 'ticketPrice' | 'name' | 'createdAt';

export interface AdminEventsQueryParams {
  page?: number;
  limit?: number;
  status?: EventStatus;
  category?: string;
  archived?: boolean;
  sortBy?: AdminEventSortBy;
  sortOrder?: SortOrder;
}

export interface AdminBookingsQueryParams {
  page?: number;
  limit?: number;
  status?: BookingStatus;
  eventId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface AdminEventBookingsQueryParams {
  page?: number;
  limit?: number;
  status?: BookingStatus;
}

export interface AdminMutatedEventDto {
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

export interface CreateAdminEventPayload {
  code?: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDateTime: string;
  ticketPrice: number;
  totalSeats: number;
}

export type UpdateAdminEventPayload = Partial<CreateAdminEventPayload>;
