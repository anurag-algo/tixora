import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as envConfig from '../config/env';
import {
  getAdminService,
  getAuthService,
  getBookingsService,
  getEventsService,
} from '../services/serviceRegistry';
import { useAuthStore } from '../store/authStore';
import { getApiErrorCode, getApiErrorStatus } from '../utils/apiError';
import { DEMO_ADMIN_CREDENTIALS, DEMO_USER_CREDENTIALS } from './demoSeedData';
import {
  demoAdminService,
  demoAuthService,
  demoBookingsService,
  demoEventsService,
} from './demoServices';
import { loadDemoState, resetDemoState } from './demoStorage';

describe('Standalone Demo Mode (VITE_DEMO_MODE)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAuthStore.getState().clearSession();
    resetDemoState();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    useAuthStore.getState().clearSession();
  });

  it('keeps production service adapters isolated when demo mode is disabled and switches only when enabled', () => {
    const spyDisabled = vi.spyOn(envConfig, 'isDemoModeEnabled').mockReturnValue(false);
    expect(getAuthService()).not.toBe(demoAuthService);
    expect(getEventsService()).not.toBe(demoEventsService);
    expect(getBookingsService()).not.toBe(demoBookingsService);
    expect(getAdminService()).not.toBe(demoAdminService);

    spyDisabled.mockReturnValue(true);
    expect(getAuthService()).toBe(demoAuthService);
    expect(getEventsService()).toBe(demoEventsService);
    expect(getBookingsService()).toBe(demoBookingsService);
    expect(getAdminService()).toBe(demoAdminService);
  });

  it('seeds realistic Indian events across categories/statuses satisfying inventory invariants', async () => {
    const state = loadDemoState();
    const categories = new Set(state.events.map((event) => event.category));
    expect(categories.has('Concerts')).toBe(true);
    expect(categories.has('Conferences')).toBe(true);
    expect(categories.has('Sports')).toBe(true);
    expect(categories.has('Theatre')).toBe(true);
    expect(categories.has('Workshops')).toBe(true);
    expect(categories.has('Festivals')).toBe(true);

    const statuses = new Set(state.events.map((event) => event.status));
    expect(statuses.has('PUBLISHED')).toBe(true);
    expect(statuses.has('DRAFT')).toBe(true);
    expect(statuses.has('CANCELLED')).toBe(true);
    expect(statuses.has('COMPLETED')).toBe(true);

    for (const event of state.events) {
      const confirmedCount = state.bookings
        .filter((b) => b.eventId === event.id && b.status === 'CONFIRMED')
        .reduce((sum, b) => sum + b.ticketCount, 0);
      expect(event.totalSeats).toBe(event.availableSeats + confirmedCount);
    }

    const published = await demoEventsService.listPublished({ page: 1, limit: 20 });
    expect(published.events.length).toBeGreaterThanOrEqual(6);
    expect(published.events.every((e) => e.status === 'PUBLISHED')).toBe(true);
  });

  it('supports demo login, USER-only registration, session persistence across reload, and logout', async () => {
    const registered = await demoAuthService.register({
      name: 'Rohan Kapoor',
      email: 'Rohan.Kapoor@Example.com',
      password: 'StrongPassword@1',
    });
    expect(registered.role).toBe('USER');
    expect(registered.email).toBe('rohan.kapoor@example.com');

    await expect(
      demoAuthService.register({
        name: 'Duplicate',
        email: 'rohan.kapoor@example.com',
        password: 'StrongPassword@1',
      }),
    ).rejects.toMatchObject({
      response: {
        status: 409,
        data: { error: { code: 'EMAIL_ALREADY_EXISTS' } },
      },
    });

    const session = await demoAuthService.login(DEMO_USER_CREDENTIALS);
    useAuthStore.getState().setSession(session.accessToken, session.user);
    expect(session.user.role).toBe('USER');

    // Simulate reload where authStore is cleared from memory, but localStorage retains demo state
    useAuthStore.getState().clearSession();
    const refreshed = await demoAuthService.refresh();
    expect(refreshed.user.email).toBe(DEMO_USER_CREDENTIALS.email);

    await demoAuthService.logout();
    try {
      await demoAuthService.refresh();
      expect.unreachable('Expected refresh to reject after logout');
    } catch (err) {
      expect(getApiErrorStatus(err)).toBe(401);
    }

    const googleNew = await demoAuthService.googleAuth({
      email: 'Meera.Nair@Gmail.com',
      name: 'Meera Nair',
    });
    expect(googleNew.user.email).toBe('meera.nair@gmail.com');
    expect(googleNew.user.role).toBe('USER');

    const googleExisting = await demoAuthService.googleAuth({
      email: 'meera.nair@gmail.com',
      name: 'Meera Nair',
    });
    expect(googleExisting.user.id).toBe(googleNew.user.id);
  });

  it('enforces booking quantity limits, idempotency, inventory updates, persistence, and cancellation rules', async () => {
    const session = await demoAuthService.login(DEMO_USER_CREDENTIALS);
    useAuthStore.getState().setSession(session.accessToken, session.user);

    const published = await demoEventsService.listPublished({ page: 1, limit: 10 });
    const targetEvent = published.events.find((e) => e.availableSeats >= 12)!;
    const initialSeats = targetEvent.availableSeats;

    await expect(demoBookingsService.createBooking(targetEvent.id, 0)).rejects.toMatchObject({
      response: { status: 400 },
    });
    await expect(demoBookingsService.createBooking(targetEvent.id, 11)).rejects.toMatchObject({
      response: { status: 400 },
    });

    const idempotencyKey = 'demo-idem-key-1';
    const created = await demoBookingsService.createBooking(targetEvent.id, 3, idempotencyKey);
    expect(created.ticketCount).toBe(3);
    expect(created.status).toBe('CONFIRMED');
    expect(created.bookingReference).toMatch(/^TIX-/);

    // Same idempotency key + same payload replays booking without decrementing inventory again
    const replayed = await demoBookingsService.createBooking(targetEvent.id, 3, idempotencyKey);
    expect(replayed.id).toBe(created.id);

    // Same idempotency key + different quantity returns 409 conflict
    await expect(
      demoBookingsService.createBooking(targetEvent.id, 4, idempotencyKey),
    ).rejects.toMatchObject({
      response: {
        status: 409,
        data: { error: { code: 'IDEMPOTENCY_KEY_CONFLICT' } },
      },
    });

    const afterBookEvent = await demoEventsService.getPublishedById(targetEvent.id);
    expect(afterBookEvent.availableSeats).toBe(initialSeats - 3);

    // Cancel booking -> restores inventory and rejects double cancellation
    const cancelled = await demoBookingsService.cancelBooking(created.id);
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.cancelledAt).not.toBeNull();

    const afterCancelEvent = await demoEventsService.getPublishedById(targetEvent.id);
    expect(afterCancelEvent.availableSeats).toBe(initialSeats);

    try {
      await demoBookingsService.cancelBooking(created.id);
      expect.unreachable('Expected duplicate cancellation to reject');
    } catch (err) {
      expect(getApiErrorStatus(err)).toBe(409);
      expect(getApiErrorCode(err)).toBe('BOOKING_ALREADY_CANCELLED');
    }
  });

  it('enforces ADMIN-only authorization and event/capacity/dashboard invariants', async () => {
    const userSession = await demoAuthService.login(DEMO_USER_CREDENTIALS);
    useAuthStore.getState().setSession(userSession.accessToken, userSession.user);

    await expect(demoAdminService.getDashboard()).rejects.toMatchObject({
      response: { status: 403 },
    });

    const adminSession = await demoAuthService.login(DEMO_ADMIN_CREDENTIALS);
    useAuthStore.getState().setSession(adminSession.accessToken, adminSession.user);

    const created = await demoAdminService.createEvent({
      code: 'DEMO-HYD-2028',
      name: 'Hyderabad Symphony Night',
      description: 'An open-air symphonic evening at Shilpakala Vedika.',
      venue: 'Shilpakala Vedika, Hyderabad',
      category: 'Concerts',
      eventDateTime: '2028-11-12T18:30:00.000Z',
      ticketPrice: 149900,
      totalSeats: 120,
    });
    expect(created.status).toBe('DRAFT');
    expect(created.availableSeats).toBe(120);

    const published = await demoAdminService.updateEventStatus(created.id, 'PUBLISHED');
    expect(published.status).toBe('PUBLISHED');

    const added = await demoAdminService.addSeats(created.id, 30);
    expect(added.totalSeats).toBe(150);
    expect(added.availableSeats).toBe(150);

    const dashboard = await demoAdminService.getDashboard();
    expect(dashboard.events.total).toBeGreaterThanOrEqual(8);
    expect(BigInt(dashboard.bookingValue.totalPaise)).toBeGreaterThan(0n);

    // Search filter + price sorting checks
    const searchMumbai = await demoEventsService.searchPublished({
      q: 'Mumbai',
      category: 'Concerts',
      minPrice: '100000',
      maxPrice: '400000',
      sortBy: 'ticketPrice',
      sortOrder: 'asc',
    });
    expect(searchMumbai.events.length).toBeGreaterThanOrEqual(1);
    expect(searchMumbai.events.every((e) => e.category === 'Concerts')).toBe(true);

    const searchDelhi = await demoEventsService.searchPublished({ q: 'New Delhi' });
    expect(searchDelhi.events.length).toBeGreaterThanOrEqual(1);

    // Resetting demo state restores clean seed dataset
    resetDemoState();
    const afterReset = loadDemoState();
    expect(afterReset.events.some((e) => e.id === created.id)).toBe(false);
  });
});
