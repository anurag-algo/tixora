import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const BOOKINGS_ME_ENDPOINT = '/api/v1/bookings/me';

function futureDate(daysAhead = 20): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('GET /api/v1/bookings/me', () => {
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
      data: { name: 'History Test User', email, passwordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  async function createPublishedEvent(createdById: string, name: string, code: string) {
    return prisma.event.create({
      data: {
        code,
        name,
        description: 'Booking history test event description.',
        venue: 'City Dome',
        category: 'Concerts',
        eventDateTime: futureDate(30),
        ticketPricePaise: 100000n,
        totalSeats: 100,
        availableSeats: 100,
        status: EventStatus.PUBLISHED,
        createdById,
      },
    });
  }

  async function seedBooking(params: {
    userId: string;
    eventId: string;
    bookingReference: string;
    ticketCount: number;
    status: BookingStatus;
    createdAt: Date;
  }) {
    return prisma.booking.create({
      data: {
        bookingReference: params.bookingReference,
        userId: params.userId,
        eventId: params.eventId,
        ticketCount: params.ticketCount,
        unitPricePaise: 100000n,
        totalPricePaise: 100000n * BigInt(params.ticketCount),
        status: params.status,
        createdAt: params.createdAt,
      },
    });
  }

  it('requires authentication and returns 401 when no token is supplied', async () => {
    const res = await request(app).get(BOOKINGS_ME_ENDPOINT);
    expect(res.status).toBe(401);
  });

  it('returns only the current user bookings sorted newest first with event summaries and string paise prices', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: alice, token: aliceToken } = await createUserAndToken(
      'alice@example.com',
      Role.USER,
    );
    const { user: bob } = await createUserAndToken('bob@example.com', Role.USER);

    const eventOne = await createPublishedEvent(admin.id, 'Jazz Evening', 'EVT-HIST-001');
    const eventTwo = await createPublishedEvent(admin.id, 'Rock Festival', 'EVT-HIST-002');

    await seedBooking({
      userId: alice.id,
      eventId: eventOne.id,
      bookingReference: 'BKG-2026-ALICEOLD',
      ticketCount: 2,
      status: BookingStatus.CONFIRMED,
      createdAt: new Date('2026-12-01T10:00:00.000Z'),
    });
    await seedBooking({
      userId: alice.id,
      eventId: eventTwo.id,
      bookingReference: 'BKG-2026-ALICENEW',
      ticketCount: 3,
      status: BookingStatus.CANCELLED,
      createdAt: new Date('2026-12-05T10:00:00.000Z'),
    });
    await seedBooking({
      userId: bob.id,
      eventId: eventOne.id,
      bookingReference: 'BKG-2026-BOBONLY1',
      ticketCount: 4,
      status: BookingStatus.CONFIRMED,
      createdAt: new Date('2026-12-06T10:00:00.000Z'),
    });

    const res = await request(app)
      .get(BOOKINGS_ME_ENDPOINT)
      .set('Authorization', `Bearer ${aliceToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Booking history retrieved successfully');

    const { bookings, pagination } = res.body.data;
    expect(bookings).toHaveLength(2);
    expect(bookings[0].bookingReference).toBe('BKG-2026-ALICENEW');
    expect(bookings[1].bookingReference).toBe('BKG-2026-ALICEOLD');

    expect(bookings[0]).toMatchObject({
      userId: alice.id,
      ticketCount: 3,
      unitPrice: '100000',
      totalPrice: '300000',
      status: BookingStatus.CANCELLED,
      event: {
        id: eventTwo.id,
        code: eventTwo.code,
        name: 'Rock Festival',
        venue: 'City Dome',
        category: 'Concerts',
        status: EventStatus.PUBLISHED,
      },
    });
    expect(pagination).toEqual({
      page: 1,
      limit: 10,
      totalItems: 2,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('supports pagination and optional booking status filtering, and rejects invalid query params', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: buyer, token: buyerToken } = await createUserAndToken(
      'buyer@example.com',
      Role.USER,
    );
    const event = await createPublishedEvent(admin.id, 'Paginated Event', 'EVT-HIST-PAGE');

    await Promise.all([
      seedBooking({
        userId: buyer.id,
        eventId: event.id,
        bookingReference: 'BKG-2026-CONF0001',
        ticketCount: 1,
        status: BookingStatus.CONFIRMED,
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
      }),
      seedBooking({
        userId: buyer.id,
        eventId: event.id,
        bookingReference: 'BKG-2026-CONF0002',
        ticketCount: 2,
        status: BookingStatus.CONFIRMED,
        createdAt: new Date('2026-12-02T10:00:00.000Z'),
      }),
      seedBooking({
        userId: buyer.id,
        eventId: event.id,
        bookingReference: 'BKG-2026-CONF0003',
        ticketCount: 1,
        status: BookingStatus.CONFIRMED,
        createdAt: new Date('2026-12-03T10:00:00.000Z'),
      }),
      seedBooking({
        userId: buyer.id,
        eventId: event.id,
        bookingReference: 'BKG-2026-CANC0001',
        ticketCount: 1,
        status: BookingStatus.CANCELLED,
        createdAt: new Date('2026-12-04T10:00:00.000Z'),
      }),
    ]);

    const confirmedPage2 = await request(app)
      .get(`${BOOKINGS_ME_ENDPOINT}?status=CONFIRMED&page=2&limit=2`)
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(confirmedPage2.status).toBe(200);
    expect(confirmedPage2.body.data.bookings).toHaveLength(1);
    expect(confirmedPage2.body.data.bookings[0].bookingReference).toBe('BKG-2026-CONF0001');
    expect(confirmedPage2.body.data.pagination).toEqual({
      page: 2,
      limit: 2,
      totalItems: 3,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });

    const cancelledOnly = await request(app)
      .get(`${BOOKINGS_ME_ENDPOINT}?status=CANCELLED`)
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(cancelledOnly.status).toBe(200);
    expect(cancelledOnly.body.data.bookings).toHaveLength(1);
    expect(cancelledOnly.body.data.bookings[0].bookingReference).toBe('BKG-2026-CANC0001');

    const invalidStatus = await request(app)
      .get(`${BOOKINGS_ME_ENDPOINT}?status=PENDING`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(invalidStatus.status).toBe(400);
    expect(invalidStatus.body.error?.code).toBe('VALIDATION_ERROR');

    const invalidLimit = await request(app)
      .get(`${BOOKINGS_ME_ENDPOINT}?limit=101`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(invalidLimit.status).toBe(400);
    expect(invalidLimit.body.error?.code).toBe('VALIDATION_ERROR');
  });
});
