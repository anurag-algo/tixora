import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const BOOKINGS_ENDPOINT = '/api/v1/bookings';

function futureDate(daysAhead = 25): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('GET /api/v1/bookings/:id', () => {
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
      data: { name: 'Booking Details User', email, passwordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  async function createBookingFixture(ownerId: string, adminId: string) {
    const event = await prisma.event.create({
      data: {
        code: `EVT-DET-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        name: 'Symphony Orchestra Live',
        description: 'Evening classical concert with full orchestra.',
        venue: 'Grand Concert Hall',
        category: 'Classical',
        eventDateTime: futureDate(25),
        ticketPricePaise: 325000n,
        totalSeats: 150,
        availableSeats: 147,
        status: EventStatus.PUBLISHED,
        createdById: adminId,
      },
    });

    const booking = await prisma.booking.create({
      data: {
        bookingReference: `BKG-2026-${Math.random().toString(16).slice(2, 10).toUpperCase()}`,
        eventId: event.id,
        userId: ownerId,
        ticketCount: 3,
        unitPricePaise: 325000n,
        totalPricePaise: 975000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    return { event, booking };
  }

  it('requires authentication and validates booking UUID param', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: owner, token: ownerToken } = await createUserAndToken(
      'owner@example.com',
      Role.USER,
    );
    const { booking } = await createBookingFixture(owner.id, admin.id);

    const unauthRes = await request(app).get(`${BOOKINGS_ENDPOINT}/${booking.id}`);
    expect(unauthRes.status).toBe(401);

    const invalidUuidRes = await request(app)
      .get(`${BOOKINGS_ENDPOINT}/not-a-valid-uuid`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(invalidUuidRes.status).toBe(400);
    expect(invalidUuidRes.body.error?.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 BOOKING_NOT_FOUND for nonexistent booking IDs', async () => {
    const { token: userToken } = await createUserAndToken('user@example.com', Role.USER);
    const missingId = '550e8400-e29b-41d4-a716-446655440000';

    const res = await request(app)
      .get(`${BOOKINGS_ENDPOINT}/${missingId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(404);
    expect(res.body.error?.code).toBe('BOOKING_NOT_FOUND');
  });

  it('allows the owning customer to view booking details and blocks other customers with 403', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: owner, token: ownerToken } = await createUserAndToken(
      'owner@example.com',
      Role.USER,
    );
    const { token: otherToken } = await createUserAndToken('other@example.com', Role.USER);
    const { event, booking } = await createBookingFixture(owner.id, admin.id);

    const ownerRes = await request(app)
      .get(`${BOOKINGS_ENDPOINT}/${booking.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.success).toBe(true);
    expect(ownerRes.body.message).toBe('Booking details retrieved successfully');
    expect(ownerRes.body.data.booking).toMatchObject({
      id: booking.id,
      bookingReference: booking.bookingReference,
      eventId: event.id,
      userId: owner.id,
      ticketCount: 3,
      unitPrice: '325000',
      totalPrice: '975000',
      status: BookingStatus.CONFIRMED,
      event: {
        id: event.id,
        code: event.code,
        name: 'Symphony Orchestra Live',
        venue: 'Grand Concert Hall',
        category: 'Classical',
        status: EventStatus.PUBLISHED,
      },
    });

    const otherRes = await request(app)
      .get(`${BOOKINGS_ENDPOINT}/${booking.id}`)
      .set('Authorization', `Bearer ${otherToken}`);

    expect(otherRes.status).toBe(403);
    expect(otherRes.body.error?.code).toBe('FORBIDDEN');
  });

  it('allows ADMIN users to access any customer booking', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: owner } = await createUserAndToken('owner@example.com', Role.USER);
    const { booking } = await createBookingFixture(owner.id, admin.id);

    const adminRes = await request(app)
      .get(`${BOOKINGS_ENDPOINT}/${booking.id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.booking.id).toBe(booking.id);
    expect(adminRes.body.data.booking.userId).toBe(owner.id);
    expect(adminRes.body.data.booking.totalPrice).toBe('975000');
  });
});
