import * as authApi from './authApi';
import * as bookingsApi from './bookingsApi';
import * as eventsApi from './eventsApi';
import type {
  AuthSessionPayload,
  AuthUser,
  LoginRequestPayload,
  LogoutAllPayload,
  RegisterRequestPayload,
} from '../types/auth';
import type { BookingDetails, ListMyBookingsParams, PaginatedBookingsData } from '../types/booking';
import type {
  ListPublishedEventsParams,
  PaginatedEventsData,
  PublicDiscoveryEvent,
  SearchPublishedEventsParams,
} from '../types/event';

export interface AuthServiceAdapter {
  register: (payload: RegisterRequestPayload) => Promise<AuthUser>;
  login: (payload: LoginRequestPayload) => Promise<AuthSessionPayload>;
  refresh: () => Promise<AuthSessionPayload>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<LogoutAllPayload>;
}

export interface EventsServiceAdapter {
  listPublished: (params?: ListPublishedEventsParams) => Promise<PaginatedEventsData>;
  searchPublished: (params?: SearchPublishedEventsParams) => Promise<PaginatedEventsData>;
  getPublishedById: (id: string) => Promise<PublicDiscoveryEvent>;
}

export interface BookingsServiceAdapter {
  createBooking: (
    eventId: string,
    ticketCount: number,
    idempotencyKey?: string,
  ) => Promise<BookingDetails>;
  listMyBookings: (params?: ListMyBookingsParams) => Promise<PaginatedBookingsData>;
  getBookingById: (bookingId: string) => Promise<BookingDetails>;
  cancelBooking: (bookingId: string) => Promise<BookingDetails>;
}

const productionAuthService: AuthServiceAdapter = {
  register: (payload) => authApi.registerUserApi(payload),
  login: (payload) => authApi.loginUserApi(payload),
  refresh: () => authApi.refreshSessionApi(),
  logout: () => authApi.logoutUserApi(),
  logoutAll: () => authApi.logoutAllSessionsApi(),
};

const productionEventsService: EventsServiceAdapter = {
  listPublished: (params) => eventsApi.fetchPublishedEvents(params),
  searchPublished: (params) => eventsApi.searchPublishedEvents(params),
  getPublishedById: (id) => eventsApi.fetchPublishedEventById(id),
};

const productionBookingsService: BookingsServiceAdapter = {
  createBooking: (eventId, ticketCount, idempotencyKey) =>
    bookingsApi.createBookingApi(eventId, ticketCount, idempotencyKey),
  listMyBookings: (params) => bookingsApi.listMyBookingsApi(params),
  getBookingById: (bookingId) => bookingsApi.getBookingByIdApi(bookingId),
  cancelBooking: (bookingId) => bookingsApi.cancelBookingApi(bookingId),
};

export function getAuthService(): AuthServiceAdapter {
  return productionAuthService;
}

export function getEventsService(): EventsServiceAdapter {
  return productionEventsService;
}

export function getBookingsService(): BookingsServiceAdapter {
  return productionBookingsService;
}
