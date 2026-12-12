import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const ADMIN_DASHBOARD_ENDPOINT = '/api/v1/admin/dashboard';

function futureDate(daysAhead = 20): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('GET /api/v1/admin/dashboard', () => {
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
      data: { name: 'Dashboard User', email, passwordHash: sharedPasswordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  it('rejects unauthenticated (401) and non-admin USER (403) requests', async () => {
    const { token: userToken } = await createUserAndToken('buyer@example.com', Role.USER);

    const unauthRes = await request(app).get(ADMIN_DASHBOARD_ENDPOINT);
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .get(ADMIN_DASHBOARD_ENDPOINT)
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error?.code).toBe('FORBIDDEN');
  });

  it('returns zeroed dashboard metrics when no events or bookings exist', async () => {
    const { token: adminToken } = await createUserAndToken('admin@example.com', Role.ADMIN);

    const res = await request(app)
      .get(ADMIN_DASHBOARD_ENDPOINT)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Admin dashboard metrics retrieved successfully');
    expect(res.body.data).toEqual({
      events: {
        total: 0,
        active: 0,
        archived: 0,
        byStatus: {
          DRAFT: 0,
          PUBLISHED: 0,
          CANCELLED: 0,
          COMPLETED: 0,
        },
      },
      bookings: {
        total: 0,
        confirmed: 0,
        cancelled: 0,
      },
      tickets: {
        totalSold: 0,
      },
      bookingValue: {
        totalPaise: '0',
      },
    });
  });

  it('aggregates event counts by status and calculates booking totals and snapshotted booking value from PostgreSQL', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: buyerOne } = await createUserAndToken('buyer1@example.com', Role.USER);
    const { user: buyerTwo } = await createUserAndToken('buyer2@example.com', Role.USER);

    const draftActive = await prisma.event.create({
      data: {
        code: 'EVT-DSH-001',
        name: 'Draft Event',
        description: 'Draft dashboard test event description.',
        venue: 'Hall A',
        category: 'Music',
        eventDateTime: futureDate(10),
        ticketPricePaise: 100000n,
        totalSeats: 100,
        availableSeats: 100,
        status: EventStatus.DRAFT,
        createdById: admin.id,
      },
    });
    const archivedDraft = await prisma.event.create({
      data: {
        code: 'EVT-DSH-002',
        name: 'Archived Draft Event',
        description: 'Archived draft dashboard test event.',
        venue: 'Hall B',
        category: 'Music',
        eventDateTime: futureDate(15),
        ticketPricePaise: 100000n,
        totalSeats: 50,
        availableSeats: 50,
        status: EventStatus.DRAFT,
        deletedAt: new Date(),
        createdById: admin.id,
      },
    });
    const publishedEvent = await prisma.event.create({
      data: {
        code: 'EVT-DSH-003',
        name: 'Published Event',
        description: 'Published dashboard test event description.',
        venue: 'Main Arena',
        category: 'Concerts',
        eventDateTime: futureDate(20),
        // Live event price was updated to 250000 after earlier bookings at 150000
        ticketPricePaise: 250000n,
        totalSeats: 100,
        availableSeats: 93,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });
    const cancelledEvent = await prisma.event.create({
      data: {
        code: 'EVT-DSH-004',
        name: 'Cancelled Event',
        description: 'Cancelled dashboard test event description.',
        venue: 'Hall C',
        category: 'Theater',
        eventDateTime: futureDate(25),
        ticketPricePaise: 50000n,
        totalSeats: 40,
        availableSeats: 40,
        status: EventStatus.CANCELLED,
        createdById: admin.id,
      },
    });

    await prisma.booking.createMany({
      data: [
        {
          bookingReference: 'BKG-2026-DSH00001',
          eventId: publishedEvent.id,
          userId: buyerOne.id,
          ticketCount: 3,
          unitPricePaise: 150000n,
          totalPricePaise: 450000n,
          status: BookingStatus.CONFIRMED,
        },
        {
          bookingReference: 'BKG-2026-DSH00002',
          eventId: publishedEvent.id,
          userId: buyerTwo.id,
          ticketCount: 4,
          unitPricePaise: 200000n,
          totalPricePaise: 800000n,
          status: BookingStatus.CONFIRMED,
        },
        {
          bookingReference: 'BKG-2026-DSH00003',
          eventId: publishedEvent.id,
          userId: buyerOne.id,
          ticketCount: 5,
          unitPricePaise: 150000n,
          totalPricePaise: 750000n,
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date(),
        },
      ],
    });

    expect([draftActive.id, archivedDraft.id, cancelledEvent.id]).toHaveLength(3);

    const res = await request(app)
      .get(ADMIN_DASHBOARD_ENDPOINT)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      events: {
        total: 4,
        active: 3,
        archived: 1,
        byStatus: {
          DRAFT: 2,
          PUBLISHED: 1,
          CANCELLED: 1,
          COMPLETED: 0,
        },
      },
      bookings: {
        total: 3,
        confirmed: 2,
        cancelled: 1,
      },
      tickets: {
        totalSold: 7,
      },
      bookingValue: {
        totalPaise: '1250000',
      },
    });
    expect(res.body.data).not.toHaveProperty('revenueCollected');
  });
});
