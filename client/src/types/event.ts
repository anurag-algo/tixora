export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'COMPLETED';

export type EventSortBy = 'eventDateTime' | 'ticketPrice' | 'name';

export type SortOrder = 'asc' | 'desc';

export interface PublicDiscoveryEvent {
  id: string;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDateTime: string;
  ticketPrice: string;
  totalSeats: number;
  availableSeats: number;
  status: EventStatus;
}

export interface PaginationMetadata {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedEventsData {
  events: PublicDiscoveryEvent[];
  pagination: PaginationMetadata;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  message: string;
  data: T;
}

export interface ListPublishedEventsParams {
  page?: number;
  limit?: number;
  sortBy?: EventSortBy;
  sortOrder?: SortOrder;
}

export interface SearchPublishedEventsParams extends ListPublishedEventsParams {
  q?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
}
