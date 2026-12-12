import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const ADMIN_EVENTS_ENDPOINT = '/api/v1/admin/events';

function offsetDays(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

describe('GET /api/v1/admin/events', () => {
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

  async function createUserAndToken(email: string, role: Role) {
    const user = await prisma.user.create({
      data: { name: 'Admin Events User', email, passwordHash: sharedPasswordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  it('rejects unauthenticated (401) and non-admin USER (403) requests', async () => {
    const { token: userToken } = await createUserAndToken('buyer@example.com', Role.USER);

    const unauthRes = await request(app).get(ADMIN_EVENTS_ENDPOINT);
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .get(ADMIN_EVENTS_ENDPOINT)
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error?.code).toBe('FORBIDDEN');
  });

  it('includes all statuses and archived events with accurate inventory and booking summaries without leaking unnecessary data', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: buyer } = await createUserAndToken('buyer@example.com', Role.USER);

    const draft = await prisma.event.create({
      data: {
        code: 'EVT-ADM-DRAFT',
        name: 'Beta Draft Concert',
        description: 'Should not leak in summary listing',
        venue: 'Hall A',
        category: 'Music',
        eventDateTime: offsetDays(10),
        ticketPricePaise: 100000n,
        totalSeats: 100,
        availableSeats: 100,
        status: EventStatus.DRAFT,
        createdById: admin.id,
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
      },
    });
    const published = await prisma.event.create({
      data: {
        code: 'EVT-ADM-PUB',
        name: 'Alpha Published Concert',
        description: 'Should not leak in summary listing',
        venue: 'Main Arena',
        category: 'Music',
        eventDateTime: offsetDays(20),
        ticketPricePaise: 250000n,
        totalSeats: 80,
        availableSeats: 74,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
        createdAt: new Date('2026-12-02T10:00:00.000Z'),
      },
    });
    const archivedPast = await prisma.event.create({
      data: {
        code: 'EVT-ADM-ARCH',
        name: 'Gamma Archived Past',
        description: 'Should not leak in summary listing',
        venue: 'Hall C',
        category: 'Tech',
        eventDateTime: offsetDays(-5),
        ticketPricePaise: 50000n,
        totalSeats: 40,
        availableSeats: 40,
        status: EventStatus.CANCELLED,
        deletedAt: new Date('2026-12-03T12:00:00.000Z'),
        createdById: admin.id,
        createdAt: new Date('2026-12-03T10:00:00.000Z'),
      },
    });
    const completed = await prisma.event.create({
      data: {
        code: 'EVT-ADM-COMP',
        name: 'Delta Completed Event',
        description: 'Should not leak in summary listing',
        venue: 'Hall D',
        category: 'Comedy',
        eventDateTime: offsetDays(-2),
        ticketPricePaise: 75000n,
        totalSeats: 60,
        availableSeats: 60,
        status: EventStatus.COMPLETED,
        createdById: admin.id,
        createdAt: new Date('2026-12-04T10:00:00.000Z'),
      },
    });

    await prisma.booking.createMany({
      data: [
        {
          bookingReference: 'BKG-2026-ADMEVT01',
          eventId: published.id,
          userId: buyer.id,
          ticketCount: 4,
          unitPricePaise: 200000n,
          totalPricePaise: 800000n,
          status: BookingStatus.CONFIRMED,
        },
        {
          bookingReference: 'BKG-2026-ADMEVT02',
          eventId: published.id,
          userId: buyer.id,
          ticketCount: 2,
          unitPricePaise: 250000n,
          totalPricePaise: 500000n,
          status: BookingStatus.CONFIRMED,
        },
        {
          bookingReference: 'BKG-2026-ADMEVT03',
          eventId: published.id,
          userId: buyer.id,
          ticketCount: 3,
          unitPricePaise: 250000n,
          totalPricePaise: 750000n,
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date(),
        },
      ],
    });

    const res = await request(app)
      .get(ADMIN_EVENTS_ENDPOINT)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Admin events retrieved successfully');

    const { events, pagination } = res.body.data;
    expect(events).toHaveLength(4);
    expect(pagination).toEqual({
      page: 1,
      limit: 10,
      totalItems: 4,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });

    // Default newest createdAt DESC
    expect(events.map((e: { id: string }) => e.id)).toEqual([
      completed.id,
      archivedPast.id,
      published.id,
      draft.id,
    ]);

    const publishedSummary = events.find((e: { id: string }) => e.id === published.id);
    expect(publishedSummary).toMatchObject({
      id: published.id,
      code: 'EVT-ADM-PUB',
      name: 'Alpha Published Concert',
      ticketPrice: '250000',
      totalSeats: 80,
      availableSeats: 74,
      status: EventStatus.PUBLISHED,
      isArchived: false,
      deletedAt: null,
      bookingSummary: {
        totalBookings: 3,
        confirmedBookings: 2,
        cancelledBookings: 1,
        confirmedTickets: 6,
        cancelledTickets: 3,
        confirmedBookingValuePaise: '1300000',
      },
    });
    expect(publishedSummary).not.toHaveProperty('description');
    expect(publishedSummary).not.toHaveProperty('createdById');
    expect(publishedSummary).not.toHaveProperty('bookings');

    const archivedSummary = events.find((e: { id: string }) => e.id === archivedPast.id);
    expect(archivedSummary.isArchived).toBe(true);
    expect(typeof archivedSummary.deletedAt).toBe('string');
  });

  it('supports pagination, status/category/archived filters, allowlisted sorting, and rejects invalid query params', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );

    await prisma.event.createMany({
      data: [
        {
          code: 'EVT-FLT-001',
          name: 'Zeta Music Night',
          description: 'Filter event 1',
          venue: 'V1',
          category: 'Music',
          eventDateTime: offsetDays(15),
          ticketPricePaise: 300000n,
          totalSeats: 50,
          availableSeats: 50,
          status: EventStatus.PUBLISHED,
          createdById: admin.id,
        },
        {
          code: 'EVT-FLT-002',
          name: 'Alpha Music Night',
          description: 'Filter event 2',
          venue: 'V2',
          category: 'Music',
          eventDateTime: offsetDays(10),
          ticketPricePaise: 100000n,
          totalSeats: 50,
          availableSeats: 50,
          status: EventStatus.PUBLISHED,
          deletedAt: new Date(),
          createdById: admin.id,
        },
        {
          code: 'EVT-FLT-003',
          name: 'Beta Music Draft',
          description: 'Filter event 3',
          venue: 'V3',
          category: 'Music',
          eventDateTime: offsetDays(20),
          ticketPricePaise: 200000n,
          totalSeats: 50,
          availableSeats: 50,
          status: EventStatus.DRAFT,
          createdById: admin.id,
        },
      ],
    });

    const filteredRes = await request(app)
      .get(
        `${ADMIN_EVENTS_ENDPOINT}?status=PUBLISHED&category=music&sortBy=ticketPrice&sortOrder=ASC&page=1&limit=1`,
      )
      .set('Authorization', `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data.events).toHaveLength(1);
    expect(filteredRes.body.data.events[0].code).toBe('EVT-FLT-002');
    expect(filteredRes.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      totalItems: 2,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const activeOnlyRes = await request(app)
      .get(`${ADMIN_EVENTS_ENDPOINT}?archived=false&sortBy=name&sortOrder=ASC`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(activeOnlyRes.status).toBe(200);
    expect(activeOnlyRes.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'EVT-FLT-003',
      'EVT-FLT-001',
    ]);

    const invalidSortRes = await request(app)
      .get(`${ADMIN_EVENTS_ENDPOINT}?sortBy=createdById`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidSortRes.status).toBe(400);
    expect(invalidSortRes.body.error?.code).toBe('VALIDATION_ERROR');

    const invalidLimitRes = await request(app)
      .get(`${ADMIN_EVENTS_ENDPOINT}?limit=101`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidLimitRes.status).toBe(400);
  });
});
