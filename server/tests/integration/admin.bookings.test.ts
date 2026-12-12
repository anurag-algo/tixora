import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const ADMIN_BOOKINGS_ENDPOINT = '/api/v1/admin/bookings';

function futureDate(daysAhead = 30): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('GET /api/v1/admin/bookings', () => {
  let sharedPasswordHash = '';

  beforeAll(async () => {
    expect(env.NODE_ENV).toBe('test');
    expect(env.TEST_DATABASE_URL).toContain('tixora_test');
    await prisma.$connect();
    sharedPasswordHash = await hashPassword('StrongPassword1!');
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

  async function createUserAndToken(email: string, role: Role, name = 'Admin Bookings User') {
    const user = await prisma.user.create({
      data: { name, email, passwordHash: sharedPasswordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  it('rejects unauthenticated (401) and non-admin USER (403) requests', async () => {
    const { token: userToken } = await createUserAndToken('buyer@example.com', Role.USER);

    const unauthRes = await request(app).get(ADMIN_BOOKINGS_ENDPOINT);
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .get(ADMIN_BOOKINGS_ENDPOINT)
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error?.code).toBe('FORBIDDEN');
  });

  it('lists bookings newest first with event/customer summaries and never exposes password hashes or session tokens', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
      'Super Admin',
    );
    const { user: alice } = await createUserAndToken('alice@example.com', Role.USER, 'Alice Buyer');
    const { user: bob } = await createUserAndToken('bob@example.com', Role.USER, 'Bob Buyer');

    await prisma.authSession.create({
      data: {
        userId: alice.id,
        familyId: 'fam-1',
        tokenHash: 'sensitive-refresh-hash-001',
        expiresAt: futureDate(7),
      },
    });

    const event = await prisma.event.create({
      data: {
        code: 'EVT-ADMBK-001',
        name: 'Admin Booking Test Concert',
        description: 'Concert description',
        venue: 'Main Arena',
        category: 'Music',
        eventDateTime: futureDate(25),
        ticketPricePaise: 150000n,
        totalSeats: 100,
        availableSeats: 95,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });

    const older = await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-ADMBK01',
        eventId: event.id,
        userId: alice.id,
        ticketCount: 2,
        unitPricePaise: 150000n,
        totalPricePaise: 300000n,
        status: BookingStatus.CONFIRMED,
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
      },
    });
    const newer = await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-ADMBK02',
        eventId: event.id,
        userId: bob.id,
        ticketCount: 3,
        unitPricePaise: 150000n,
        totalPricePaise: 450000n,
        status: BookingStatus.CONFIRMED,
        createdAt: new Date('2026-12-05T10:00:00.000Z'),
      },
    });

    const res = await request(app)
      .get(ADMIN_BOOKINGS_ENDPOINT)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Admin bookings retrieved successfully');

    const { bookings, pagination } = res.body.data;
    expect(bookings).toHaveLength(2);
    expect(bookings.map((b: { id: string }) => b.id)).toEqual([newer.id, older.id]);
    expect(bookings[1]).toMatchObject({
      id: older.id,
      bookingReference: 'BKG-2026-ADMBK01',
      ticketCount: 2,
      unitPrice: '150000',
      totalPrice: '300000',
      status: BookingStatus.CONFIRMED,
      customer: {
        id: alice.id,
        name: 'Alice Buyer',
        email: 'alice@example.com',
        role: Role.USER,
      },
      event: {
        id: event.id,
        code: 'EVT-ADMBK-001',
        name: 'Admin Booking Test Concert',
      },
    });

    const rawText = JSON.stringify(res.body);
    expect(rawText).not.toContain('passwordHash');
    expect(rawText).not.toContain(sharedPasswordHash);
    expect(rawText).not.toContain('sensitive-refresh-hash-001');
    expect(rawText).not.toContain('tokenHash');
    expect(bookings[1].customer).not.toHaveProperty('sessions');

    expect(pagination).toEqual({
      page: 1,
      limit: 10,
      totalItems: 2,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('supports pagination and combined filters for status, eventId, and date range, and validates invalid params', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: buyer } = await createUserAndToken('buyer@example.com', Role.USER);

    const eventOne = await prisma.event.create({
      data: {
        code: 'EVT-FLT-A',
        name: 'Event Alpha',
        description: 'Event A description',
        venue: 'Venue A',
        category: 'Music',
        eventDateTime: futureDate(15),
        ticketPricePaise: 100000n,
        totalSeats: 100,
        availableSeats: 95,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });
    const eventTwo = await prisma.event.create({
      data: {
        code: 'EVT-FLT-B',
        name: 'Event Beta',
        description: 'Event B description',
        venue: 'Venue B',
        category: 'Tech',
        eventDateTime: futureDate(20),
        ticketPricePaise: 200000n,
        totalSeats: 100,
        availableSeats: 98,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });

    await prisma.booking.createMany({
      data: [
        {
          bookingReference: 'BKG-2026-FLT0001',
          eventId: eventOne.id,
          userId: buyer.id,
          ticketCount: 2,
          unitPricePaise: 100000n,
          totalPricePaise: 200000n,
          status: BookingStatus.CONFIRMED,
          createdAt: new Date('2026-12-01T10:00:00.000Z'),
        },
        {
          bookingReference: 'BKG-2026-FLT0002',
          eventId: eventOne.id,
          userId: buyer.id,
          ticketCount: 3,
          unitPricePaise: 100000n,
          totalPricePaise: 300000n,
          status: BookingStatus.CONFIRMED,
          createdAt: new Date('2026-12-05T10:00:00.000Z'),
        },
        {
          bookingReference: 'BKG-2026-FLT0003',
          eventId: eventOne.id,
          userId: buyer.id,
          ticketCount: 1,
          unitPricePaise: 100000n,
          totalPricePaise: 100000n,
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date('2026-12-06T10:00:00.000Z'),
          createdAt: new Date('2026-12-05T12:00:00.000Z'),
        },
        {
          bookingReference: 'BKG-2026-FLT0004',
          eventId: eventTwo.id,
          userId: buyer.id,
          ticketCount: 2,
          unitPricePaise: 200000n,
          totalPricePaise: 400000n,
          status: BookingStatus.CONFIRMED,
          createdAt: new Date('2026-12-05T14:00:00.000Z'),
        },
      ],
    });

    const filteredRes = await request(app)
      .get(
        `${ADMIN_BOOKINGS_ENDPOINT}?status=CONFIRMED&eventId=${eventOne.id}&dateFrom=2026-12-03T00:00:00.000Z&dateTo=2026-12-07T00:00:00.000Z&page=1&limit=5`,
      )
      .set('Authorization', `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data.bookings).toHaveLength(1);
    expect(filteredRes.body.data.bookings[0].bookingReference).toBe('BKG-2026-FLT0002');
    expect(filteredRes.body.data.pagination.totalItems).toBe(1);

    const invalidUuidRes = await request(app)
      .get(`${ADMIN_BOOKINGS_ENDPOINT}?eventId=not-a-uuid`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidUuidRes.status).toBe(400);

    const invalidRangeRes = await request(app)
      .get(
        `${ADMIN_BOOKINGS_ENDPOINT}?dateFrom=2026-12-10T00:00:00.000Z&dateTo=2026-12-01T00:00:00.000Z`,
      )
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidRangeRes.status).toBe(400);

    const invalidStatusRes = await request(app)
      .get(`${ADMIN_BOOKINGS_ENDPOINT}?status=PENDING`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidStatusRes.status).toBe(400);
  });
});
