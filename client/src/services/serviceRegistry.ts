import * as adminApi from './adminApi';
import * as authApi from './authApi';
import * as bookingsApi from './bookingsApi';
import * as eventsApi from './eventsApi';
import { isDemoModeEnabled } from '../config/env';
import {
  demoAdminService,
  demoAuthService,
  demoBookingsService,
  demoEventsService,
} from '../demo/demoServices';
import type {
  AdminBookingsQueryParams,
  AdminDashboardMetrics,
  AdminEventBookingReportData,
  AdminEventBookingsQueryParams,
  AdminEventsQueryParams,
  AdminMutatedEventDto,
  CreateAdminEventPayload,
  PaginatedAdminBookingsData,
  PaginatedAdminEventsData,
  UpdateAdminEventPayload,
} from '../types/admin';
import type {
  AuthSessionPayload,
  AuthUser,
  GoogleAuthRequestPayload,
  LoginRequestPayload,
  LogoutAllPayload,
  RegisterRequestPayload,
} from '../types/auth';
import type { BookingDetails, ListMyBookingsParams, PaginatedBookingsData } from '../types/booking';
import type {
  EventStatus,
  ListPublishedEventsParams,
  PaginatedEventsData,
  PublicDiscoveryEvent,
  SearchPublishedEventsParams,
} from '../types/event';

export interface AuthServiceAdapter {
  register: (payload: RegisterRequestPayload) => Promise<AuthUser>;
  login: (payload: LoginRequestPayload) => Promise<AuthSessionPayload>;
  googleAuth: (payload: GoogleAuthRequestPayload) => Promise<AuthSessionPayload>;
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

export interface AdminServiceAdapter {
  getDashboard: () => Promise<AdminDashboardMetrics>;
  listEvents: (params?: AdminEventsQueryParams) => Promise<PaginatedAdminEventsData>;
  listBookings: (params?: AdminBookingsQueryParams) => Promise<PaginatedAdminBookingsData>;
  getEventBookingsReport: (
    eventId: string,
    params?: AdminEventBookingsQueryParams,
  ) => Promise<AdminEventBookingReportData>;
  createEvent: (payload: CreateAdminEventPayload) => Promise<AdminMutatedEventDto>;
  updateEvent: (eventId: string, payload: UpdateAdminEventPayload) => Promise<AdminMutatedEventDto>;
  updateEventStatus: (eventId: string, status: EventStatus) => Promise<AdminMutatedEventDto>;
  archiveEvent: (eventId: string) => Promise<AdminMutatedEventDto>;
  addSeats: (eventId: string, additionalSeats: number) => Promise<AdminMutatedEventDto>;
  updateCapacity: (eventId: string, totalSeats: number) => Promise<AdminMutatedEventDto>;
}

const productionAuthService: AuthServiceAdapter = {
  register: (payload) => authApi.registerUserApi(payload),
  login: (payload) => authApi.loginUserApi(payload),
  googleAuth: (payload) => authApi.googleAuthApi(payload),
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

const productionAdminService: AdminServiceAdapter = {
  getDashboard: () => adminApi.getAdminDashboardApi(),
  listEvents: (params) => adminApi.listAdminEventsApi(params),
  listBookings: (params) => adminApi.listAdminBookingsApi(params),
  getEventBookingsReport: (eventId, params) =>
    adminApi.getAdminEventBookingReportApi(eventId, params),
  createEvent: (payload) => adminApi.createAdminEventApi(payload),
  updateEvent: (eventId, payload) => adminApi.updateAdminEventApi(eventId, payload),
  updateEventStatus: (eventId, status) => adminApi.updateAdminEventStatusApi(eventId, status),
  archiveEvent: (eventId) => adminApi.archiveAdminEventApi(eventId),
  addSeats: (eventId, additionalSeats) => adminApi.addAdminEventSeatsApi(eventId, additionalSeats),
  updateCapacity: (eventId, totalSeats) =>
    adminApi.updateAdminEventCapacityApi(eventId, totalSeats),
};

export function getAuthService(): AuthServiceAdapter {
  return isDemoModeEnabled() ? demoAuthService : productionAuthService;
}

export function getEventsService(): EventsServiceAdapter {
  return isDemoModeEnabled() ? demoEventsService : productionEventsService;
}

export function getBookingsService(): BookingsServiceAdapter {
  return isDemoModeEnabled() ? demoBookingsService : productionBookingsService;
}

export function getAdminService(): AdminServiceAdapter {
  return isDemoModeEnabled() ? demoAdminService : productionAdminService;
}
