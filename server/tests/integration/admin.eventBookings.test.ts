import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const ADMIN_EVENTS_ENDPOINT = '/api/v1/admin/events';

function futureDate(daysAhead = 30): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('GET /api/v1/admin/events/:id/bookings', () => {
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

  async function createUserAndToken(email: string, role: Role, name = 'Report Test User') {
    const user = await prisma.user.create({
      data: { name, email, passwordHash: sharedPasswordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  it('rejects unauthenticated (401) and non-admin USER (403) requests, invalid UUIDs (400), and missing events (404)', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { token: userToken } = await createUserAndToken('buyer@example.com', Role.USER);

    const event = await prisma.event.create({
      data: {
        code: 'EVT-REP-AUTH',
        name: 'Auth Report Event',
        description: 'Report auth check event',
        venue: 'Hall A',
        category: 'Music',
        eventDateTime: futureDate(20),
        ticketPricePaise: 100000n,
        totalSeats: 50,
        availableSeats: 50,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });

    const unauthRes = await request(app).get(`${ADMIN_EVENTS_ENDPOINT}/${event.id}/bookings`);
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .get(`${ADMIN_EVENTS_ENDPOINT}/${event.id}/bookings`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error?.code).toBe('FORBIDDEN');

    const invalidUuidRes = await request(app)
      .get(`${ADMIN_EVENTS_ENDPOINT}/invalid-id/bookings`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidUuidRes.status).toBe(400);
    expect(invalidUuidRes.body.error?.code).toBe('VALIDATION_ERROR');

    const missingEventId = '550e8400-e29b-41d4-a716-446655440000';
    const missingRes = await request(app)
      .get(`${ADMIN_EVENTS_ENDPOINT}/${missingEventId}/bookings`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error?.code).toBe('EVENT_NOT_FOUND');
  });

  it('returns paginated event bookings with ticket totals, customer summaries, and status filtering', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: alice } = await createUserAndToken('alice@example.com', Role.USER, 'Alice');
    const { user: bob } = await createUserAndToken('bob@example.com', Role.USER, 'Bob');

    const targetEvent = await prisma.event.create({
      data: {
        code: 'EVT-REP-001',
        name: 'Target Report Event',
        description: 'Report target event',
        venue: 'Main Stadium',
        category: 'Music',
        eventDateTime: futureDate(30),
        ticketPricePaise: 200000n,
        totalSeats: 100,
        availableSeats: 93,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });
    const otherEvent = await prisma.event.create({
      data: {
        code: 'EVT-REP-OTHER',
        name: 'Other Event',
        description: 'Unrelated event',
        venue: 'Side Hall',
        category: 'Tech',
        eventDateTime: futureDate(30),
        ticketPricePaise: 100000n,
        totalSeats: 50,
        availableSeats: 45,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });

    await prisma.booking.createMany({
      data: [
        {
          bookingReference: 'BKG-2026-REP0001',
          eventId: targetEvent.id,
          userId: alice.id,
          ticketCount: 3,
          unitPricePaise: 150000n,
          totalPricePaise: 450000n,
          status: BookingStatus.CONFIRMED,
          createdAt: new Date('2026-12-01T10:00:00.000Z'),
        },
        {
          bookingReference: 'BKG-2026-REP0002',
          eventId: targetEvent.id,
          userId: bob.id,
          ticketCount: 4,
          unitPricePaise: 200000n,
          totalPricePaise: 800000n,
          status: BookingStatus.CONFIRMED,
          createdAt: new Date('2026-12-03T10:00:00.000Z'),
        },
        {
          bookingReference: 'BKG-2026-REP0003',
          eventId: targetEvent.id,
          userId: alice.id,
          ticketCount: 2,
          unitPricePaise: 200000n,
          totalPricePaise: 400000n,
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date('2026-12-04T10:00:00.000Z'),
          createdAt: new Date('2026-12-02T10:00:00.000Z'),
        },
        {
          bookingReference: 'BKG-2026-REPOTHER',
          eventId: otherEvent.id,
          userId: bob.id,
          ticketCount: 5,
          unitPricePaise: 100000n,
          totalPricePaise: 500000n,
          status: BookingStatus.CONFIRMED,
          createdAt: new Date('2026-12-05T10:00:00.000Z'),
        },
      ],
    });

    const fullReportRes = await request(app)
      .get(`${ADMIN_EVENTS_ENDPOINT}/${targetEvent.id}/bookings?page=1&limit=2`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(fullReportRes.status).toBe(200);
    expect(fullReportRes.body.success).toBe(true);
    expect(fullReportRes.body.message).toBe('Event booking report retrieved successfully');

    expect(fullReportRes.body.data.event).toMatchObject({
      id: targetEvent.id,
      code: 'EVT-REP-001',
      name: 'Target Report Event',
      ticketPrice: '200000',
      totalSeats: 100,
      availableSeats: 93,
      status: EventStatus.PUBLISHED,
      isArchived: false,
    });
    expect(fullReportRes.body.data.summary).toEqual({
      totalBookings: 3,
      confirmedBookings: 2,
      cancelledBookings: 1,
      confirmedTickets: 7,
      cancelledTickets: 2,
      confirmedBookingValuePaise: '1250000',
      filteredTicketTotal: 9,
    });
    expect(fullReportRes.body.data.bookings).toHaveLength(2);
    expect(fullReportRes.body.data.bookings[0].bookingReference).toBe('BKG-2026-REP0002');
    expect(fullReportRes.body.data.bookings[1].bookingReference).toBe('BKG-2026-REP0003');
    expect(fullReportRes.body.data.bookings[0].customer).toEqual({
      id: bob.id,
      name: 'Bob',
      email: 'bob@example.com',
      role: Role.USER,
    });
    expect(fullReportRes.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      totalItems: 3,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const confirmedOnlyRes = await request(app)
      .get(`${ADMIN_EVENTS_ENDPOINT}/${targetEvent.id}/bookings?status=CONFIRMED`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(confirmedOnlyRes.status).toBe(200);
    expect(confirmedOnlyRes.body.data.bookings).toHaveLength(2);
    expect(confirmedOnlyRes.body.data.summary.filteredTicketTotal).toBe(7);

    const cancelledOnlyRes = await request(app)
      .get(`${ADMIN_EVENTS_ENDPOINT}/${targetEvent.id}/bookings?status=CANCELLED`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(cancelledOnlyRes.status).toBe(200);
    expect(cancelledOnlyRes.body.data.bookings).toHaveLength(1);
    expect(cancelledOnlyRes.body.data.bookings[0].bookingReference).toBe('BKG-2026-REP0003');
    expect(cancelledOnlyRes.body.data.summary.filteredTicketTotal).toBe(2);

    const rawText = JSON.stringify(fullReportRes.body);
    expect(rawText).not.toContain('passwordHash');
    expect(rawText).not.toContain(sharedPasswordHash);
  });
});
