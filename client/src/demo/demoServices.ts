import { ALLOWED_ADMIN_STATUS_TRANSITIONS } from '../features/admin/adminValidation';
import type {
  AdminServiceAdapter,
  AuthServiceAdapter,
  BookingsServiceAdapter,
  EventsServiceAdapter,
} from '../services/serviceRegistry';
import { useAuthStore } from '../store/authStore';
import type {
  AdminBookingListItem,
  AdminBookingsQueryParams,
  AdminDashboardMetrics,
  AdminEventBookingReportData,
  AdminEventBookingSummary,
  AdminEventBookingsQueryParams,
  AdminEventListItem,
  AdminEventSummary,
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
import type {
  BookingDetails,
  BookingEventSummary,
  ListMyBookingsParams,
  PaginatedBookingsData,
} from '../types/booking';
import type {
  EventStatus,
  ListPublishedEventsParams,
  PaginatedEventsData,
  PaginationMetadata,
  PublicDiscoveryEvent,
  SearchPublishedEventsParams,
} from '../types/event';
import { createNormalizedApiError, type NormalizedApiErrorShape } from '../utils/apiError';

function createDemoError(
  status: number,
  code: string,
  message: string,
): Error & NormalizedApiErrorShape {
  const shape = createNormalizedApiError(status, code, message);
  const error = new Error(message) as Error & NormalizedApiErrorShape;
  error.response = shape.response;
  return error;
}
import type { DemoBookingRecord, DemoEventRecord, DemoState, DemoUserRecord } from './demoSeedData';
import { loadDemoState, saveDemoState } from './demoStorage';

function generateDemoUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const randomPart = Math.random().toString(16).slice(2, 14).padEnd(12, '0');
  return `40000000-0000-4000-8000-${randomPart}`;
}

function toAuthUser(record: DemoUserRecord): AuthUser {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    createdAt: record.createdAt,
  };
}

function toPublicEvent(event: DemoEventRecord): PublicDiscoveryEvent {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    eventDateTime: event.eventDateTime,
    ticketPrice: event.ticketPricePaise,
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    status: event.status,
  };
}

function toBookingEventSummary(event: DemoEventRecord): BookingEventSummary {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    eventDateTime: event.eventDateTime,
    status: event.status,
  };
}

function toAdminReportBookingItem(booking: DemoBookingRecord, customer: DemoUserRecord) {
  return {
    id: booking.id,
    bookingReference: booking.bookingReference,
    eventId: booking.eventId,
    userId: booking.userId,
    ticketCount: booking.ticketCount,
    unitPrice: booking.unitPricePaise,
    totalPrice: booking.totalPricePaise,
    status: booking.status,
    cancelledAt: booking.cancelledAt,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    customer: {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      role: customer.role,
    },
  };
}

function toBookingDetails(booking: DemoBookingRecord, event: DemoEventRecord): BookingDetails {
  return {
    id: booking.id,
    bookingReference: booking.bookingReference,
    eventId: booking.eventId,
    userId: booking.userId,
    ticketCount: booking.ticketCount,
    unitPrice: booking.unitPricePaise,
    totalPrice: booking.totalPricePaise,
    status: booking.status,
    cancelledAt: booking.cancelledAt,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    event: toBookingEventSummary(event),
  };
}

function computeEventBookingSummary(
  eventId: string,
  bookings: DemoBookingRecord[],
): AdminEventBookingSummary {
  const eventBookings = bookings.filter((b) => b.eventId === eventId);
  let confirmedBookings = 0;
  let cancelledBookings = 0;
  let confirmedTickets = 0;
  let cancelledTickets = 0;
  let confirmedBookingValuePaise = 0n;

  for (const booking of eventBookings) {
    if (booking.status === 'CONFIRMED') {
      confirmedBookings += 1;
      confirmedTickets += booking.ticketCount;
      confirmedBookingValuePaise += BigInt(booking.totalPricePaise);
    } else {
      cancelledBookings += 1;
      cancelledTickets += booking.ticketCount;
    }
  }

  return {
    totalBookings: eventBookings.length,
    confirmedBookings,
    cancelledBookings,
    confirmedTickets,
    cancelledTickets,
    confirmedBookingValuePaise: confirmedBookingValuePaise.toString(),
  };
}

function toAdminEventSummary(event: DemoEventRecord): AdminEventSummary {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    eventDateTime: event.eventDateTime,
    ticketPrice: event.ticketPricePaise,
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    status: event.status,
    isArchived: event.deletedAt !== null,
    deletedAt: event.deletedAt,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function toAdminEventListItem(
  event: DemoEventRecord,
  bookings: DemoBookingRecord[],
): AdminEventListItem {
  return {
    ...toAdminEventSummary(event),
    bookingSummary: computeEventBookingSummary(event.id, bookings),
  };
}

function toAdminMutatedEventDto(event: DemoEventRecord): AdminMutatedEventDto {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    eventDateTime: event.eventDateTime,
    ticketPrice: Number(event.ticketPricePaise),
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    status: event.status,
    createdById: event.createdById,
    deletedAt: event.deletedAt,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function paginateItems<T>(
  items: T[],
  requestedPage = 1,
  requestedLimit = 10,
): { slice: T[]; pagination: PaginationMetadata } {
  const limit = Math.min(Math.max(1, requestedLimit), 100);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const start = (page - 1) * limit;

  return {
    slice: items.slice(start, start + limit),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

function requireDemoAuthenticatedUser(state: DemoState): DemoUserRecord {
  const storeUser = useAuthStore.getState().user;
  const activeId = storeUser?.id ?? state.currentUserId;

  if (!activeId) {
    throw createDemoError(401, 'UNAUTHENTICATED', 'Authentication required.');
  }

  const user = state.users.find((u) => u.id === activeId);
  if (!user) {
    throw createDemoError(401, 'UNAUTHENTICATED', 'Authentication required.');
  }

  return user;
}

function requireDemoAdminUser(state: DemoState): DemoUserRecord {
  const user = requireDemoAuthenticatedUser(state);
  if (user.role !== 'ADMIN') {
    throw createDemoError(403, 'FORBIDDEN', 'Administrator privileges required.');
  }
  return user;
}

function sortEvents<
  T extends {
    id: string;
    eventDateTime: string;
    ticketPrice: string;
    name: string;
    createdAt?: string;
  },
>(
  items: T[],
  sortBy: 'eventDateTime' | 'ticketPrice' | 'name' | 'createdAt' = 'eventDateTime',
  sortOrder: 'asc' | 'desc' = 'asc',
): T[] {
  const direction = sortOrder === 'desc' ? -1 : 1;
  return [...items].sort((a, b) => {
    let comparison: number;
    if (sortBy === 'ticketPrice') {
      const diff = BigInt(a.ticketPrice) - BigInt(b.ticketPrice);
      comparison = diff > 0n ? 1 : diff < 0n ? -1 : 0;
    } else if (sortBy === 'name') {
      comparison = a.name.localeCompare(b.name);
    } else if (sortBy === 'createdAt') {
      comparison =
        Date.parse(a.createdAt ?? a.eventDateTime) - Date.parse(b.createdAt ?? b.eventDateTime);
    } else {
      comparison = Date.parse(a.eventDateTime) - Date.parse(b.eventDateTime);
    }

    if (comparison !== 0) {
      return comparison * direction;
    }
    return a.id.localeCompare(b.id) * direction;
  });
}

function findNonArchivedEvent(state: DemoState, eventId: string): DemoEventRecord {
  const event = state.events.find((e) => e.id === eventId && e.deletedAt === null);
  if (!event) {
    throw createDemoError(404, 'EVENT_NOT_FOUND', 'Event not found or has been archived.');
  }
  return event;
}

export const demoAuthService: AuthServiceAdapter = {
  async register(payload: RegisterRequestPayload): Promise<AuthUser> {
    const state = loadDemoState();
    const normalizedEmail = payload.email.trim().toLowerCase();

    if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw createDemoError(
        409,
        'EMAIL_ALREADY_EXISTS',
        'An account with this email already exists.',
      );
    }

    const now = new Date().toISOString();
    const created: DemoUserRecord = {
      id: generateDemoUuid(),
      name: payload.name.trim(),
      email: normalizedEmail,
      role: 'USER',
      createdAt: now,
      password: payload.password,
    };

    state.users.push(created);
    saveDemoState(state);
    return toAuthUser(created);
  },

  async login(payload: LoginRequestPayload): Promise<AuthSessionPayload> {
    const state = loadDemoState();
    const normalizedEmail = payload.email.trim().toLowerCase();

    const user = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || user.password !== payload.password) {
      throw createDemoError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    state.currentUserId = user.id;
    saveDemoState(state);

    return {
      accessToken: `demo-access-token-${user.id}`,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: toAuthUser(user),
    };
  },

  async googleAuth(payload: GoogleAuthRequestPayload): Promise<AuthSessionPayload> {
    const state = loadDemoState();
    const rawEmail = payload.email?.trim().toLowerCase() ?? '';
    if (!rawEmail || !rawEmail.includes('@')) {
      throw createDemoError(
        400,
        'INVALID_GOOGLE_EMAIL',
        'A valid Google email address is required.',
      );
    }

    let user = state.users.find((u) => u.email.toLowerCase() === rawEmail);
    if (!user) {
      const fallbackName = rawEmail.split('@')[0] || 'Google User';
      user = {
        id: generateDemoUuid(),
        name: payload.name?.trim() || fallbackName,
        email: rawEmail,
        role: 'USER',
        createdAt: new Date().toISOString(),
        password: `google-oauth-${generateDemoUuid()}`,
      };
      state.users.push(user);
    }

    state.currentUserId = user.id;
    saveDemoState(state);

    return {
      accessToken: `demo-access-token-${user.id}`,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: toAuthUser(user),
    };
  },

  async refresh(): Promise<AuthSessionPayload> {
    const state = loadDemoState();
    if (!state.currentUserId) {
      throw createDemoError(401, 'UNAUTHENTICATED', 'No active demo session.');
    }

    const user = state.users.find((u) => u.id === state.currentUserId);
    if (!user) {
      state.currentUserId = null;
      saveDemoState(state);
      throw createDemoError(401, 'UNAUTHENTICATED', 'No active demo session.');
    }

    return {
      accessToken: `demo-access-token-${user.id}`,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: toAuthUser(user),
    };
  },

  async logout(): Promise<void> {
    const state = loadDemoState();
    state.currentUserId = null;
    saveDemoState(state);
  },

  async logoutAll(): Promise<LogoutAllPayload> {
    const state = loadDemoState();
    state.currentUserId = null;
    saveDemoState(state);
    return { revokedCount: 1 };
  },
};

export const demoEventsService: EventsServiceAdapter = {
  async listPublished(params?: ListPublishedEventsParams): Promise<PaginatedEventsData> {
    const state = loadDemoState();
    const now = Date.now();
    const upcomingPublished = state.events
      .filter(
        (e) =>
          e.status === 'PUBLISHED' && e.deletedAt === null && Date.parse(e.eventDateTime) > now,
      )
      .map(toPublicEvent);

    const sorted = sortEvents(
      upcomingPublished,
      params?.sortBy ?? 'eventDateTime',
      params?.sortOrder ?? 'asc',
    );
    const { slice, pagination } = paginateItems(sorted, params?.page ?? 1, params?.limit ?? 10);

    return {
      events: slice,
      pagination,
    };
  },

  async searchPublished(params?: SearchPublishedEventsParams): Promise<PaginatedEventsData> {
    const state = loadDemoState();
    const now = Date.now();
    const qLower = params?.q?.trim().toLowerCase() ?? '';
    const nameLower = params?.name?.trim().toLowerCase() ?? '';
    const venueLower = params?.venue?.trim().toLowerCase() ?? '';
    const categoryLower = params?.category?.trim().toLowerCase() ?? '';
    const dateFromMs = params?.dateFrom ? Date.parse(params.dateFrom) : null;
    const dateToMs = params?.dateTo ? Date.parse(params.dateTo) : null;
    const minPricePaise = params?.minPrice ? BigInt(params.minPrice) : null;
    const maxPricePaise = params?.maxPrice ? BigInt(params.maxPrice) : null;

    const filtered = state.events
      .filter((event) => {
        if (
          event.status !== 'PUBLISHED' ||
          event.deletedAt !== null ||
          Date.parse(event.eventDateTime) <= now
        ) {
          return false;
        }

        if (
          qLower &&
          !event.name.toLowerCase().includes(qLower) &&
          !event.venue.toLowerCase().includes(qLower)
        ) {
          return false;
        }
        if (nameLower && !event.name.toLowerCase().includes(nameLower)) {
          return false;
        }
        if (venueLower && !event.venue.toLowerCase().includes(venueLower)) {
          return false;
        }
        if (categoryLower && event.category.toLowerCase() !== categoryLower) {
          return false;
        }

        const eventMs = Date.parse(event.eventDateTime);
        if (dateFromMs !== null && !Number.isNaN(dateFromMs) && eventMs < dateFromMs) {
          return false;
        }
        if (dateToMs !== null && !Number.isNaN(dateToMs) && eventMs > dateToMs) {
          return false;
        }

        const pricePaise = BigInt(event.ticketPricePaise);
        if (minPricePaise !== null && pricePaise < minPricePaise) {
          return false;
        }
        if (maxPricePaise !== null && pricePaise > maxPricePaise) {
          return false;
        }

        return true;
      })
      .map(toPublicEvent);

    const sorted = sortEvents(
      filtered,
      params?.sortBy ?? 'eventDateTime',
      params?.sortOrder ?? 'asc',
    );
    const { slice, pagination } = paginateItems(sorted, params?.page ?? 1, params?.limit ?? 10);

    return {
      events: slice,
      pagination,
    };
  },

  async getPublishedById(id: string): Promise<PublicDiscoveryEvent> {
    const state = loadDemoState();
    const event = state.events.find(
      (e) => e.id === id && e.status === 'PUBLISHED' && e.deletedAt === null,
    );
    if (!event) {
      throw createDemoError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }
    return toPublicEvent(event);
  },
};

export const demoBookingsService: BookingsServiceAdapter = {
  async createBooking(
    eventId: string,
    ticketCount: number,
    idempotencyKey?: string,
  ): Promise<BookingDetails> {
    const state = loadDemoState();
    const user = requireDemoAuthenticatedUser(state);

    if (user.role !== 'USER') {
      throw createDemoError(403, 'FORBIDDEN', 'Only customer accounts can create bookings.');
    }

    if (!Number.isInteger(ticketCount) || ticketCount < 1 || ticketCount > 10) {
      throw createDemoError(
        400,
        'INVALID_TICKET_COUNT',
        'Ticket quantity must be an integer between 1 and 10.',
      );
    }

    if (idempotencyKey) {
      const existingRecord = state.idempotencyRecords.find(
        (record) => record.userId === user.id && record.key === idempotencyKey,
      );
      if (existingRecord) {
        if (existingRecord.eventId !== eventId || existingRecord.ticketCount !== ticketCount) {
          throw createDemoError(
            409,
            'IDEMPOTENCY_KEY_CONFLICT',
            'Idempotency-Key was already used with a different booking payload.',
          );
        }

        const existingBooking = state.bookings.find((b) => b.id === existingRecord.bookingId);
        const existingEvent = state.events.find((e) => e.id === existingRecord.eventId);
        if (existingBooking && existingEvent) {
          return toBookingDetails(existingBooking, existingEvent);
        }
      }
    }

    const event = findNonArchivedEvent(state, eventId);
    if (event.status !== 'PUBLISHED') {
      throw createDemoError(
        409,
        'EVENT_NOT_BOOKABLE',
        'Bookings are only accepted for published events.',
      );
    }

    if (Date.parse(event.eventDateTime) <= Date.now()) {
      throw createDemoError(
        409,
        'EVENT_ALREADY_STARTED',
        'Cannot book tickets after an event has started.',
      );
    }

    if (event.availableSeats < ticketCount) {
      throw createDemoError(
        409,
        'INSUFFICIENT_SEATS',
        `Only ${event.availableSeats} seat(s) remaining for this event.`,
      );
    }

    const now = new Date().toISOString();
    const unitPricePaise = event.ticketPricePaise;
    const totalPricePaise = (BigInt(unitPricePaise) * BigInt(ticketCount)).toString();
    const randomRef = Math.random().toString(36).slice(2, 7).toUpperCase();

    const booking: DemoBookingRecord = {
      id: generateDemoUuid(),
      bookingReference: `TIX-${new Date().getUTCFullYear()}-${randomRef}`,
      eventId: event.id,
      userId: user.id,
      ticketCount,
      unitPricePaise,
      totalPricePaise,
      status: 'CONFIRMED',
      cancelledAt: null,
      createdAt: now,
      updatedAt: now,
    };

    event.availableSeats -= ticketCount;
    event.updatedAt = now;
    state.bookings.unshift(booking);

    if (idempotencyKey) {
      state.idempotencyRecords.push({
        userId: user.id,
        key: idempotencyKey,
        eventId: event.id,
        ticketCount,
        bookingId: booking.id,
      });
    }

    saveDemoState(state);
    return toBookingDetails(booking, event);
  },

  async listMyBookings(params?: ListMyBookingsParams): Promise<PaginatedBookingsData> {
    const state = loadDemoState();
    const user = requireDemoAuthenticatedUser(state);

    const mine = state.bookings
      .filter((booking) => {
        if (booking.userId !== user.id) {
          return false;
        }
        if (params?.status && booking.status !== params.status) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const { slice, pagination } = paginateItems(mine, params?.page ?? 1, params?.limit ?? 10);
    const bookings = slice
      .map((booking) => {
        const event = state.events.find((e) => e.id === booking.eventId);
        return event ? toBookingDetails(booking, event) : null;
      })
      .filter((item): item is BookingDetails => item !== null);

    return {
      bookings,
      pagination,
    };
  },

  async getBookingById(bookingId: string): Promise<BookingDetails> {
    const state = loadDemoState();
    const user = requireDemoAuthenticatedUser(state);

    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      throw createDemoError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
    }

    if (booking.userId !== user.id && user.role !== 'ADMIN') {
      throw createDemoError(403, 'FORBIDDEN', 'You are not authorized to view this booking.');
    }

    const event = state.events.find((e) => e.id === booking.eventId);
    if (!event) {
      throw createDemoError(404, 'EVENT_NOT_FOUND', 'Booking event could not be located.');
    }

    return toBookingDetails(booking, event);
  },

  async cancelBooking(bookingId: string): Promise<BookingDetails> {
    const state = loadDemoState();
    const user = requireDemoAuthenticatedUser(state);

    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      throw createDemoError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
    }

    if (booking.userId !== user.id && user.role !== 'ADMIN') {
      throw createDemoError(403, 'FORBIDDEN', 'You are not authorized to cancel this booking.');
    }

    if (booking.status !== 'CONFIRMED') {
      throw createDemoError(
        409,
        'BOOKING_ALREADY_CANCELLED',
        'Only confirmed bookings can be cancelled.',
      );
    }

    const event = state.events.find((e) => e.id === booking.eventId);
    if (!event) {
      throw createDemoError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }

    if (Date.parse(event.eventDateTime) <= Date.now()) {
      throw createDemoError(
        409,
        'EVENT_ALREADY_STARTED',
        'Bookings cannot be cancelled once the event has started.',
      );
    }

    const now = new Date().toISOString();
    booking.status = 'CANCELLED';
    booking.cancelledAt = now;
    booking.updatedAt = now;
    event.availableSeats += booking.ticketCount;
    event.updatedAt = now;

    saveDemoState(state);
    return toBookingDetails(booking, event);
  },
};

export const demoAdminService: AdminServiceAdapter = {
  async getDashboard(): Promise<AdminDashboardMetrics> {
    const state = loadDemoState();
    requireDemoAdminUser(state);

    const byStatus: Record<EventStatus, number> = {
      DRAFT: 0,
      PUBLISHED: 0,
      CANCELLED: 0,
      COMPLETED: 0,
    };

    let active = 0;
    let archived = 0;
    for (const event of state.events) {
      byStatus[event.status] += 1;
      if (event.deletedAt === null) {
        active += 1;
      } else {
        archived += 1;
      }
    }

    let confirmed = 0;
    let cancelled = 0;
    let totalSold = 0;
    let totalPaise = 0n;

    for (const booking of state.bookings) {
      if (booking.status === 'CONFIRMED') {
        confirmed += 1;
        totalSold += booking.ticketCount;
        totalPaise += BigInt(booking.totalPricePaise);
      } else {
        cancelled += 1;
      }
    }

    return {
      events: {
        total: state.events.length,
        active,
        archived,
        byStatus,
      },
      bookings: {
        total: state.bookings.length,
        confirmed,
        cancelled,
      },
      tickets: {
        totalSold,
      },
      bookingValue: {
        totalPaise: totalPaise.toString(),
      },
    };
  },

  async listEvents(params?: AdminEventsQueryParams): Promise<PaginatedAdminEventsData> {
    const state = loadDemoState();
    requireDemoAdminUser(state);

    const filtered = state.events
      .filter((event) => {
        if (params?.archived === true && event.deletedAt === null) {
          return false;
        }
        if (params?.archived === false && event.deletedAt !== null) {
          return false;
        }
        if (params?.status && event.status !== params.status) {
          return false;
        }
        if (params?.category && event.category.toLowerCase() !== params.category.toLowerCase()) {
          return false;
        }
        return true;
      })
      .map((event) => toAdminEventListItem(event, state.bookings));

    const sorted = sortEvents(filtered, params?.sortBy ?? 'createdAt', params?.sortOrder ?? 'desc');
    const { slice, pagination } = paginateItems(sorted, params?.page ?? 1, params?.limit ?? 10);

    return {
      events: slice,
      pagination,
    };
  },

  async listBookings(params?: AdminBookingsQueryParams): Promise<PaginatedAdminBookingsData> {
    const state = loadDemoState();
    requireDemoAdminUser(state);

    const fromMs = params?.dateFrom ? Date.parse(params.dateFrom) : null;
    const toMs = params?.dateTo ? Date.parse(params.dateTo) : null;

    const filtered = state.bookings
      .filter((booking) => {
        if (params?.status && booking.status !== params.status) {
          return false;
        }
        if (params?.eventId && booking.eventId !== params.eventId) {
          return false;
        }
        const createdMs = Date.parse(booking.createdAt);
        if (fromMs !== null && !Number.isNaN(fromMs) && createdMs < fromMs) {
          return false;
        }
        if (toMs !== null && !Number.isNaN(toMs) && createdMs > toMs) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const { slice, pagination } = paginateItems(filtered, params?.page ?? 1, params?.limit ?? 10);
    const bookings: AdminBookingListItem[] = slice
      .map((booking) => {
        const event = state.events.find((e) => e.id === booking.eventId);
        const customer = state.users.find((u) => u.id === booking.userId);
        if (!event || !customer) {
          return null;
        }

        return {
          ...toAdminReportBookingItem(booking, customer),
          event: toBookingEventSummary(event),
        };
      })
      .filter((item): item is AdminBookingListItem => item !== null);

    return {
      bookings,
      pagination,
    };
  },

  async getEventBookingsReport(
    eventId: string,
    params?: AdminEventBookingsQueryParams,
  ): Promise<AdminEventBookingReportData> {
    const state = loadDemoState();
    requireDemoAdminUser(state);

    const event = state.events.find((e) => e.id === eventId);
    if (!event) {
      throw createDemoError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }

    const summary = computeEventBookingSummary(event.id, state.bookings);
    const filtered = state.bookings
      .filter((booking) => {
        if (booking.eventId !== event.id) {
          return false;
        }
        if (params?.status && booking.status !== params.status) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const filteredTicketTotal = filtered.reduce((sum, b) => sum + b.ticketCount, 0);
    const { slice, pagination } = paginateItems(filtered, params?.page ?? 1, params?.limit ?? 10);

    const bookings = slice
      .map((booking) => {
        const customer = state.users.find((u) => u.id === booking.userId);
        return customer ? toAdminReportBookingItem(booking, customer) : null;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return {
      event: toAdminEventSummary(event),
      summary: {
        ...summary,
        filteredTicketTotal,
      },
      bookings,
      pagination,
    };
  },

  async createEvent(payload: CreateAdminEventPayload): Promise<AdminMutatedEventDto> {
    const state = loadDemoState();
    const admin = requireDemoAdminUser(state);

    if (Date.parse(payload.eventDateTime) <= Date.now()) {
      throw createDemoError(400, 'EVENT_DATE_IN_PAST', 'Event date & time must be in the future.');
    }

    const generatedCode =
      payload.code?.trim().toUpperCase() ||
      `TIX-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    if (state.events.some((e) => e.code === generatedCode)) {
      throw createDemoError(409, 'EVENT_CODE_EXISTS', 'Event code already exists.');
    }

    const now = new Date().toISOString();
    const created: DemoEventRecord = {
      id: generateDemoUuid(),
      code: generatedCode,
      name: payload.name.trim(),
      description: payload.description.trim(),
      venue: payload.venue.trim(),
      category: payload.category.trim(),
      eventDateTime: payload.eventDateTime,
      ticketPricePaise: String(payload.ticketPrice),
      totalSeats: payload.totalSeats,
      availableSeats: payload.totalSeats,
      status: 'DRAFT',
      createdById: admin.id,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    state.events.unshift(created);
    saveDemoState(state);
    return toAdminMutatedEventDto(created);
  },

  async updateEvent(
    eventId: string,
    payload: UpdateAdminEventPayload,
  ): Promise<AdminMutatedEventDto> {
    const state = loadDemoState();
    requireDemoAdminUser(state);

    const event = findNonArchivedEvent(state, eventId);
    if (payload.code) {
      const normalizedCode = payload.code.trim().toUpperCase();
      if (state.events.some((e) => e.id !== event.id && e.code === normalizedCode)) {
        throw createDemoError(409, 'EVENT_CODE_EXISTS', 'Event code already exists.');
      }
      event.code = normalizedCode;
    }

    if (payload.eventDateTime && Date.parse(payload.eventDateTime) <= Date.now()) {
      throw createDemoError(400, 'EVENT_DATE_IN_PAST', 'Event date & time must be in the future.');
    }

    if (payload.totalSeats !== undefined) {
      const confirmedTickets = computeEventBookingSummary(
        event.id,
        state.bookings,
      ).confirmedTickets;
      if (payload.totalSeats < confirmedTickets) {
        throw createDemoError(
          409,
          'CAPACITY_BELOW_CONFIRMED_BOOKINGS',
          `Capacity cannot be reduced below ${confirmedTickets} confirmed tickets.`,
        );
      }
      event.totalSeats = payload.totalSeats;
      event.availableSeats = payload.totalSeats - confirmedTickets;
    }

    if (payload.name !== undefined) event.name = payload.name.trim();
    if (payload.description !== undefined) event.description = payload.description.trim();
    if (payload.venue !== undefined) event.venue = payload.venue.trim();
    if (payload.category !== undefined) event.category = payload.category.trim();
    if (payload.eventDateTime !== undefined) event.eventDateTime = payload.eventDateTime;
    if (payload.ticketPrice !== undefined) {
      event.ticketPricePaise = String(payload.ticketPrice);
    }
    event.updatedAt = new Date().toISOString();

    saveDemoState(state);
    return toAdminMutatedEventDto(event);
  },

  async updateEventStatus(eventId: string, nextStatus: EventStatus): Promise<AdminMutatedEventDto> {
    const state = loadDemoState();
    requireDemoAdminUser(state);

    const event = findNonArchivedEvent(state, eventId);
    const allowed = ALLOWED_ADMIN_STATUS_TRANSITIONS[event.status];
    if (!allowed.includes(nextStatus)) {
      throw createDemoError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot transition event from ${event.status} to ${nextStatus}.`,
      );
    }

    if (nextStatus === 'PUBLISHED' && Date.parse(event.eventDateTime) <= Date.now()) {
      throw createDemoError(
        409,
        'EVENT_DATE_IN_PAST',
        'Only upcoming future events can be published.',
      );
    }

    event.status = nextStatus;
    event.updatedAt = new Date().toISOString();

    saveDemoState(state);
    return toAdminMutatedEventDto(event);
  },

  async archiveEvent(eventId: string): Promise<AdminMutatedEventDto> {
    const state = loadDemoState();
    requireDemoAdminUser(state);

    const event = findNonArchivedEvent(state, eventId);
    const { confirmedBookings } = computeEventBookingSummary(event.id, state.bookings);
    if (confirmedBookings > 0) {
      throw createDemoError(
        409,
        'EVENT_HAS_CONFIRMED_BOOKINGS',
        'Cannot archive an event with active confirmed bookings.',
      );
    }

    const now = new Date().toISOString();
    event.deletedAt = now;
    event.updatedAt = now;

    saveDemoState(state);
    return toAdminMutatedEventDto(event);
  },

  async addSeats(eventId: string, additionalSeats: number): Promise<AdminMutatedEventDto> {
    const state = loadDemoState();
    requireDemoAdminUser(state);

    const event = findNonArchivedEvent(state, eventId);
    if (event.status === 'CANCELLED') {
      throw createDemoError(409, 'EVENT_CANCELLED', 'Cannot add capacity to a cancelled event.');
    }
    if (!Number.isInteger(additionalSeats) || additionalSeats < 1) {
      throw createDemoError(
        400,
        'INVALID_CAPACITY',
        'Additional seats must be a positive whole number.',
      );
    }

    event.totalSeats += additionalSeats;
    event.availableSeats += additionalSeats;
    event.updatedAt = new Date().toISOString();

    saveDemoState(state);
    return toAdminMutatedEventDto(event);
  },

  async updateCapacity(eventId: string, totalSeats: number): Promise<AdminMutatedEventDto> {
    const state = loadDemoState();
    requireDemoAdminUser(state);

    const event = findNonArchivedEvent(state, eventId);
    if (!Number.isInteger(totalSeats) || totalSeats < 1) {
      throw createDemoError(400, 'INVALID_CAPACITY', 'Capacity must be a positive integer.');
    }

    const { confirmedTickets } = computeEventBookingSummary(event.id, state.bookings);
    if (totalSeats < confirmedTickets) {
      throw createDemoError(
        409,
        'CAPACITY_BELOW_CONFIRMED_BOOKINGS',
        `Capacity cannot be reduced below ${confirmedTickets} confirmed tickets.`,
      );
    }

    event.totalSeats = totalSeats;
    event.availableSeats = totalSeats - confirmedTickets;
    event.updatedAt = new Date().toISOString();

    saveDemoState(state);
    return toAdminMutatedEventDto(event);
  },
};
