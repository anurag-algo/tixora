import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const EVENTS_ENDPOINT = '/api/v1/events';

function futureDate(daysAhead = 30): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('POST /api/v1/events/:id/add-seats', () => {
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
      data: { name: 'Capacity Admin User', email, passwordHash: sharedPasswordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  async function createEventRecord(
    createdById: string,
    overrides: Partial<{
      totalSeats: number;
      availableSeats: number;
      status: EventStatus;
      deletedAt: Date | null;
    }> = {},
  ) {
    const totalSeats = overrides.totalSeats ?? 50;
    return prisma.event.create({
      data: {
        code: `EVT-ADD-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        name: 'Capacity Growth Event',
        description: 'Integration test event for adding seats capacity.',
        venue: 'Main Pavilion',
        category: 'Conferences',
        eventDateTime: futureDate(20),
        ticketPricePaise: 100000n,
        totalSeats,
        availableSeats: overrides.availableSeats ?? totalSeats,
        status: overrides.status ?? EventStatus.PUBLISHED,
        createdById,
        deletedAt: overrides.deletedAt ?? null,
      },
    });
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

  it('rejects unauthenticated requests (401) and non-admin USER requests (403)', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: userToken } = await createUserAndToken('buyer@example.com', Role.USER);
    const event = await createEventRecord(admin.id);

    const unauthRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/add-seats`)
      .send({ additionalSeats: 10 });
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ additionalSeats: 10 });
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error?.code).toBe('FORBIDDEN');
  });

  it('validates event UUID and rejects invalid additionalSeats quantities', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const event = await createEventRecord(admin.id, { totalSeats: 50 });

    const invalidUuidRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/invalid-id/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ additionalSeats: 10 });
    expect(invalidUuidRes.status).toBe(400);
    expect(invalidUuidRes.body.error?.code).toBe('VALIDATION_ERROR');

    for (const invalidQty of [0, -5, 2.5, '10', null, 1_000_001, undefined]) {
      const res = await request(app)
        .post(`${EVENTS_ENDPOINT}/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(invalidQty === undefined ? {} : { additionalSeats: invalidQty });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe('VALIDATION_ERROR');
    }

    const overflowRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ additionalSeats: 999_951 });
    expect(overflowRes.status).toBe(400);

    const refreshed = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(refreshed.totalSeats).toBe(50);
    expect(refreshed.availableSeats).toBe(50);
  });

  it('rejects missing, archived, cancelled, and completed events without changing inventory', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const missingId = '550e8400-e29b-41d4-a716-446655440000';
    const archived = await createEventRecord(admin.id, { deletedAt: new Date() });
    const cancelled = await createEventRecord(admin.id, { status: EventStatus.CANCELLED });
    const completed = await createEventRecord(admin.id, { status: EventStatus.COMPLETED });

    const missingRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${missingId}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ additionalSeats: 10 });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error?.code).toBe('EVENT_NOT_FOUND');

    const archivedRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${archived.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ additionalSeats: 10 });
    expect(archivedRes.status).toBe(404);
    expect(archivedRes.body.error?.code).toBe('EVENT_NOT_FOUND');

    for (const evt of [cancelled, completed]) {
      const res = await request(app)
        .post(`${EVENTS_ENDPOINT}/${evt.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ additionalSeats: 10 });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe('EVENT_NOT_MODIFIABLE');
    }
  });

  it('increases both totalSeats and availableSeats equally on DRAFT and PUBLISHED events with existing bookings', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: buyer } = await createUserAndToken('buyer@example.com', Role.USER);

    const publishedEvent = await createEventRecord(admin.id, {
      totalSeats: 100,
      availableSeats: 88,
      status: EventStatus.PUBLISHED,
    });
    await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-ADD00001',
        eventId: publishedEvent.id,
        userId: buyer.id,
        ticketCount: 12,
        unitPricePaise: 100000n,
        totalPricePaise: 1200000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const addPublishedRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${publishedEvent.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ additionalSeats: 25 });

    expect(addPublishedRes.status).toBe(200);
    expect(addPublishedRes.body.success).toBe(true);
    expect(addPublishedRes.body.message).toBe('Event seats added successfully');
    expect(addPublishedRes.body.data.event.totalSeats).toBe(125);
    expect(addPublishedRes.body.data.event.availableSeats).toBe(113);

    const { confirmedTickets } = await assertInventoryInvariant(publishedEvent.id);
    expect(confirmedTickets).toBe(12);

    const draftEvent = await createEventRecord(admin.id, {
      totalSeats: 40,
      status: EventStatus.DRAFT,
    });
    const addDraftRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${draftEvent.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ additionalSeats: 15 });

    expect(addDraftRes.status).toBe(200);
    expect(addDraftRes.body.data.event.totalSeats).toBe(55);
    expect(addDraftRes.body.data.event.availableSeats).toBe(55);
    await assertInventoryInvariant(draftEvent.id);
  });

  it('applies concurrent add-seats requests atomically without losing updates', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const event = await createEventRecord(admin.id, { totalSeats: 100 });

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`${EVENTS_ENDPOINT}/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ additionalSeats: 10 }),
      ),
    );

    expect(responses.every((res) => res.status === 200)).toBe(true);

    const { event: refreshed } = await assertInventoryInvariant(event.id);
    expect(refreshed.totalSeats).toBe(150);
    expect(refreshed.availableSeats).toBe(150);
  });
});
