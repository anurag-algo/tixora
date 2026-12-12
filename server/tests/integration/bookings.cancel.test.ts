import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import * as bookingsRepository from '../../src/modules/bookings/bookings.repository.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const BOOKINGS_ENDPOINT = '/api/v1/bookings';

function offsetDate(hoursOffset: number): Date {
  return new Date(Date.now() + hoursOffset * 60 * 60 * 1000);
}

describe('POST /api/v1/bookings/:id/cancel', () => {
  beforeAll(async () => {
    expect(env.NODE_ENV).toBe('test');
    expect(env.TEST_DATABASE_URL).toContain('tixora_test');
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();
    await disconnectPrisma();
  });

  async function createUserAndToken(email: string, role: Role = Role.USER) {
    const passwordHash = await hashPassword('StrongPassword1!');
    const user = await prisma.user.create({
      data: { name: 'Cancel Test User', email, passwordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  async function createBookedEventFixture(
    adminId: string,
    ownerId: string,
    overrides: Partial<{
      totalSeats: number;
      ticketCount: number;
      eventDateTime: Date;
      eventStatus: EventStatus;
    }> = {},
  ) {
    const totalSeats = overrides.totalSeats ?? 30;
    const ticketCount = overrides.ticketCount ?? 4;

    const event = await prisma.event.create({
      data: {
        code: `EVT-CANC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        name: 'Cancellation Test Concert',
        description: 'Integration test event for booking cancellation flows.',
        venue: 'Arena Hall',
        category: 'Music',
        eventDateTime: overrides.eventDateTime ?? offsetDate(48),
        ticketPricePaise: 150000n,
        totalSeats,
        availableSeats: totalSeats - ticketCount,
        status: overrides.eventStatus ?? EventStatus.PUBLISHED,
        createdById: adminId,
      },
    });

    const booking = await prisma.booking.create({
      data: {
        bookingReference: `BKG-2026-${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
        eventId: event.id,
        userId: ownerId,
        ticketCount,
        unitPricePaise: 150000n,
        totalPricePaise: 150000n * BigInt(ticketCount),
        status: BookingStatus.CONFIRMED,
      },
    });

    return { event, booking };
  }

  async function assertInventoryInvariant(eventId: string) {
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    const confirmedAgg = await prisma.booking.aggregate({
      where: { eventId, status: BookingStatus.CONFIRMED },
      _sum: { ticketCount: true },
    });
    const confirmedTickets = confirmedAgg._sum.ticketCount ?? 0;

    expect(event.totalSeats).toBe(event.availableSeats + confirmedTickets);
    return { event, confirmedTickets };
  }

  it('requires authentication, validates UUID params, and returns 404 for nonexistent bookings', async () => {
    const { token: userToken } = await createUserAndToken('buyer@example.com', Role.USER);
    const missingId = '550e8400-e29b-41d4-a716-446655440000';

    const unauthRes = await request(app).post(`${BOOKINGS_ENDPOINT}/${missingId}/cancel`);
    expect(unauthRes.status).toBe(401);

    const invalidUuidRes = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/invalid-uuid/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(invalidUuidRes.status).toBe(400);
    expect(invalidUuidRes.body.error?.code).toBe('VALIDATION_ERROR');

    const missingRes = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/${missingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error?.code).toBe('BOOKING_NOT_FOUND');
  });

  it('blocks another customer from cancelling someone else booking with 403 and follows existing ADMIN access policy', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: owner } = await createUserAndToken('owner@example.com', Role.USER);
    const { token: intruderToken } = await createUserAndToken('intruder@example.com', Role.USER);

    const { event, booking } = await createBookedEventFixture(admin.id, owner.id, {
      totalSeats: 20,
      ticketCount: 5,
    });

    const intruderRes = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${intruderToken}`);

    expect(intruderRes.status).toBe(403);
    expect(intruderRes.body.error?.code).toBe('FORBIDDEN');

    const unchangedBooking = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(unchangedBooking.status).toBe(BookingStatus.CONFIRMED);
    await assertInventoryInvariant(event.id);

    const adminRes = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.booking.status).toBe(BookingStatus.CANCELLED);
    expect(typeof adminRes.body.data.booking.cancelledAt).toBe('string');

    const { event: afterAdminCancel, confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(afterAdminCancel.availableSeats).toBe(20);
    expect(confirmedTickets).toBe(0);
  });

  it('restores exact ticket quantity on owner cancellation, sets cancelledAt, preserves snapshots, and rejects repeated cancellation', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: owner, token: ownerToken } = await createUserAndToken(
      'owner@example.com',
      Role.USER,
    );

    const { event, booking } = await createBookedEventFixture(admin.id, owner.id, {
      totalSeats: 25,
      ticketCount: 6,
    });

    const cancelRes = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.success).toBe(true);
    expect(cancelRes.body.message).toBe('Booking cancelled successfully');

    const cancelled = cancelRes.body.data.booking;
    expect(cancelled).toMatchObject({
      id: booking.id,
      bookingReference: booking.bookingReference,
      ticketCount: 6,
      unitPrice: '150000',
      totalPrice: '900000',
      status: BookingStatus.CANCELLED,
    });
    expect(typeof cancelled.cancelledAt).toBe('string');
    expect(Number.isNaN(Date.parse(cancelled.cancelledAt))).toBe(false);

    const { event: afterCancel, confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(afterCancel.availableSeats).toBe(25);
    expect(confirmedTickets).toBe(0);

    const secondCancelRes = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(secondCancelRes.status).toBe(409);
    expect(secondCancelRes.body.error?.code).toBe('BOOKING_ALREADY_CANCELLED');

    const { event: afterSecond, confirmedTickets: confirmedAfterSecond } =
      await assertInventoryInvariant(event.id);
    expect(afterSecond.availableSeats).toBe(25);
    expect(confirmedAfterSecond).toBe(0);
  });

  it('rejects cancellation after the event has already started without altering booking or inventory', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: owner, token: ownerToken } = await createUserAndToken(
      'owner@example.com',
      Role.USER,
    );

    const { event, booking } = await createBookedEventFixture(admin.id, owner.id, {
      totalSeats: 20,
      ticketCount: 3,
      eventDateTime: offsetDate(-1),
    });

    const res = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(409);
    expect(res.body.error?.code).toBe('EVENT_ALREADY_STARTED');

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.status).toBe(BookingStatus.CONFIRMED);
    expect(stored.cancelledAt).toBeNull();

    const { event: refreshed, confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(refreshed.availableSeats).toBe(17);
    expect(confirmedTickets).toBe(3);
  });

  it('prevents double restoration under concurrent cancellation requests', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: owner, token: ownerToken } = await createUserAndToken(
      'owner@example.com',
      Role.USER,
    );

    const { event, booking } = await createBookedEventFixture(admin.id, owner.id, {
      totalSeats: 15,
      ticketCount: 5,
    });

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`${BOOKINGS_ENDPOINT}/${booking.id}/cancel`)
          .set('Authorization', `Bearer ${ownerToken}`),
      ),
    );

    const succeeded = responses.filter((res) => res.status === 200);
    const rejected = responses.filter((res) => res.status === 409);

    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(4);
    for (const res of rejected) {
      expect(res.body.error?.code).toBe('BOOKING_ALREADY_CANCELLED');
    }

    const { event: refreshed, confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(refreshed.availableSeats).toBe(15);
    expect(confirmedTickets).toBe(0);
  });

  it('rolls back inventory restoration atomically if booking cancellation update fails mid-transaction', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: owner, token: ownerToken } = await createUserAndToken(
      'owner@example.com',
      Role.USER,
    );

    const { event, booking } = await createBookedEventFixture(admin.id, owner.id, {
      totalSeats: 20,
      ticketCount: 4,
    });

    vi.spyOn(bookingsRepository, 'markBookingCancelledRecord').mockRejectedValueOnce(
      new Error('Simulated booking cancel write failure'),
    );

    const res = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(500);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.status).toBe(BookingStatus.CONFIRMED);

    const { event: refreshed, confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(refreshed.availableSeats).toBe(16);
    expect(confirmedTickets).toBe(4);
  });
});
