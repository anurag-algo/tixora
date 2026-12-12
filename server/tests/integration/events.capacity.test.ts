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

describe('PATCH /api/v1/events/:id/capacity', () => {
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
      data: { name: 'Capacity Update User', email, passwordHash: sharedPasswordHash, role },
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
    const totalSeats = overrides.totalSeats ?? 100;
    return prisma.event.create({
      data: {
        code: `EVT-CAP-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        name: 'Capacity Target Event',
        description: 'Integration test event for capacity updates.',
        venue: 'City Hall',
        category: 'Theater',
        eventDateTime: futureDate(25),
        ticketPricePaise: 150000n,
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
      .patch(`${EVENTS_ENDPOINT}/${event.id}/capacity`)
      .send({ totalSeats: 120 });
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/capacity`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ totalSeats: 120 });
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error?.code).toBe('FORBIDDEN');
  });

  it('validates event UUID and totalSeats bounds', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const event = await createEventRecord(admin.id, { totalSeats: 50 });

    const invalidUuidRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/bad-uuid/capacity`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 80 });
    expect(invalidUuidRes.status).toBe(400);
    expect(invalidUuidRes.body.error?.code).toBe('VALIDATION_ERROR');

    for (const invalidCapacity of [0, -1, 12.5, '80', null, 1_000_001, undefined]) {
      const res = await request(app)
        .patch(`${EVENTS_ENDPOINT}/${event.id}/capacity`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(invalidCapacity === undefined ? {} : { totalSeats: invalidCapacity });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects missing, archived, cancelled, and completed events', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const missingId = '550e8400-e29b-41d4-a716-446655440000';
    const archived = await createEventRecord(admin.id, { deletedAt: new Date() });
    const cancelled = await createEventRecord(admin.id, { status: EventStatus.CANCELLED });
    const completed = await createEventRecord(admin.id, { status: EventStatus.COMPLETED });

    const missingRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${missingId}/capacity`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 120 });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error?.code).toBe('EVENT_NOT_FOUND');

    const archivedRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${archived.id}/capacity`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 120 });
    expect(archivedRes.status).toBe(404);
    expect(archivedRes.body.error?.code).toBe('EVENT_NOT_FOUND');

    for (const evt of [cancelled, completed]) {
      const res = await request(app)
        .patch(`${EVENTS_ENDPOINT}/${evt.id}/capacity`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 120 });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe('EVENT_NOT_MODIFIABLE');
    }
  });

  it('recalculates availableSeats accurately when increasing or decreasing capacity with confirmed and cancelled bookings', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: buyer } = await createUserAndToken('buyer@example.com', Role.USER);

    const event = await createEventRecord(admin.id, {
      totalSeats: 100,
      availableSeats: 75,
    });
    await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-CAPCONF1',
        eventId: event.id,
        userId: buyer.id,
        ticketCount: 25,
        unitPricePaise: 150000n,
        totalPricePaise: 3750000n,
        status: BookingStatus.CONFIRMED,
      },
    });
    await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-CAPCANC1',
        eventId: event.id,
        userId: buyer.id,
        ticketCount: 15,
        unitPricePaise: 150000n,
        totalPricePaise: 2250000n,
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date(),
      },
    });

    const reduceRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/capacity`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 40 });

    expect(reduceRes.status).toBe(200);
    expect(reduceRes.body.success).toBe(true);
    expect(reduceRes.body.message).toBe('Event capacity updated successfully');
    expect(reduceRes.body.data.event.totalSeats).toBe(40);
    expect(reduceRes.body.data.event.availableSeats).toBe(15);
    await assertInventoryInvariant(event.id);

    const soldOutExactRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/capacity`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 25 });

    expect(soldOutExactRes.status).toBe(200);
    expect(soldOutExactRes.body.data.event.totalSeats).toBe(25);
    expect(soldOutExactRes.body.data.event.availableSeats).toBe(0);
    await assertInventoryInvariant(event.id);

    const expandRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/capacity`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 150 });

    expect(expandRes.status).toBe(200);
    expect(expandRes.body.data.event.totalSeats).toBe(150);
    expect(expandRes.body.data.event.availableSeats).toBe(125);
    await assertInventoryInvariant(event.id);
  });

  it('rejects reducing capacity below confirmed tickets and rejects corrupted initial invariants', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: buyer } = await createUserAndToken('buyer@example.com', Role.USER);

    const event = await createEventRecord(admin.id, {
      totalSeats: 60,
      availableSeats: 40,
    });
    await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-CAPHIGH1',
        eventId: event.id,
        userId: buyer.id,
        ticketCount: 20,
        unitPricePaise: 150000n,
        totalPricePaise: 3000000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const tooLowRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/capacity`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 19 });

    expect(tooLowRes.status).toBe(409);
    expect(tooLowRes.body.error?.code).toBe('INSUFFICIENT_CAPACITY');

    const { event: unchanged } = await assertInventoryInvariant(event.id);
    expect(unchanged.totalSeats).toBe(60);
    expect(unchanged.availableSeats).toBe(40);

    const corruptedEvent = await createEventRecord(admin.id, {
      totalSeats: 50,
      availableSeats: 50,
    });
    await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-CORRUPT1',
        eventId: corruptedEvent.id,
        userId: buyer.id,
        ticketCount: 10,
        unitPricePaise: 150000n,
        totalPricePaise: 1500000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const corruptRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${corruptedEvent.id}/capacity`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totalSeats: 80 });

    expect(corruptRes.status).toBe(409);
    expect(corruptRes.body.error?.code).toBe('INVENTORY_INVARIANT_VIOLATION');
  });
});
