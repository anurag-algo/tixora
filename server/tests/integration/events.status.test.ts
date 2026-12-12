import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const EVENTS_ENDPOINT = '/api/v1/events';

function offsetDate(daysOffset: number): Date {
  return new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
}

describe('PATCH /api/v1/events/:id/status', () => {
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

  async function createUserAndToken(email: string, role: Role) {
    const passwordHash = await hashPassword('StrongPassword1!');
    const user = await prisma.user.create({
      data: { name: 'Status Test User', email, passwordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  async function createEventRecord(
    createdById: string,
    overrides: Partial<{
      code: string;
      status: EventStatus;
      eventDateTime: Date;
      totalSeats: number;
      availableSeats: number;
      deletedAt: Date | null;
    }> = {},
  ) {
    const totalSeats = overrides.totalSeats ?? 100;
    return prisma.event.create({
      data: {
        code: overrides.code ?? `EVT-STAT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Status Test Event',
        description: 'Status transition test event description.',
        venue: 'Main Arena',
        category: 'Music',
        eventDateTime: overrides.eventDateTime ?? offsetDate(15),
        ticketPricePaise: 120000n,
        totalSeats,
        availableSeats: overrides.availableSeats ?? totalSeats,
        status: overrides.status ?? EventStatus.DRAFT,
        createdById,
        deletedAt: overrides.deletedAt ?? null,
      },
    });
  }

  it('rejects unauthenticated (401) and non-admin USER (403) requests', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: userToken } = await createUserAndToken('customer@example.com', Role.USER);
    const event = await createEventRecord(admin.id);

    const unauthRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/status`)
      .send({ status: EventStatus.PUBLISHED });
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/status`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: EventStatus.PUBLISHED });
    expect(forbiddenRes.status).toBe(403);
  });

  it('validates UUID param, status enum, and returns 404 for missing or archived events', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const event = await createEventRecord(admin.id);
    const archived = await createEventRecord(admin.id, { deletedAt: new Date() });

    const invalidUuidRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/invalid-id/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: EventStatus.PUBLISHED });
    expect(invalidUuidRes.status).toBe(400);
    expect(invalidUuidRes.body.error?.code).toBe('VALIDATION_ERROR');

    const invalidStatusRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ARCHIVED' });
    expect(invalidStatusRes.status).toBe(400);
    expect(invalidStatusRes.body.error?.code).toBe('VALIDATION_ERROR');

    const missingRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/00000000-0000-4000-8000-000000000001/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: EventStatus.PUBLISHED });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error?.code).toBe('EVENT_NOT_FOUND');

    const archivedRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${archived.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: EventStatus.PUBLISHED });
    expect(archivedRes.status).toBe(404);
    expect(archivedRes.body.error?.code).toBe('EVENT_NOT_FOUND');
  });

  it('publishes a valid future DRAFT event and rejects publishing a past event', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const futureEvent = await createEventRecord(admin.id, { eventDateTime: offsetDate(10) });
    const pastEvent = await createEventRecord(admin.id, { eventDateTime: offsetDate(-2) });

    const publishRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${futureEvent.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: EventStatus.PUBLISHED });

    expect(publishRes.status).toBe(200);
    expect(publishRes.body.success).toBe(true);
    expect(publishRes.body.data.event.status).toBe(EventStatus.PUBLISHED);

    const pastRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${pastEvent.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: EventStatus.PUBLISHED });

    expect(pastRes.status).toBe(409);
    expect(pastRes.body.error?.code).toBe('EVENT_DATE_IN_PAST');
  });

  it('supports DRAFT -> CANCELLED, PUBLISHED -> COMPLETED, and keeps event cancellation separate from customer bookings', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: customer } = await createUserAndToken('buyer@example.com', Role.USER);

    const draftEvent = await createEventRecord(admin.id, { status: EventStatus.DRAFT });
    const draftCancelRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${draftEvent.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: EventStatus.CANCELLED });
    expect(draftCancelRes.status).toBe(200);
    expect(draftCancelRes.body.data.event.status).toBe(EventStatus.CANCELLED);

    const completedTarget = await createEventRecord(admin.id, { status: EventStatus.PUBLISHED });
    const completeRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${completedTarget.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: EventStatus.COMPLETED });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.event.status).toBe(EventStatus.COMPLETED);

    const publishedWithBooking = await createEventRecord(admin.id, {
      status: EventStatus.PUBLISHED,
      totalSeats: 50,
      availableSeats: 45,
    });
    const booking = await prisma.booking.create({
      data: {
        eventId: publishedWithBooking.id,
        userId: customer.id,
        ticketCount: 5,
        unitPricePaise: 120000n,
        totalPricePaise: 600000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const cancelEventRes = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${publishedWithBooking.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: EventStatus.CANCELLED });
    expect(cancelEventRes.status).toBe(200);
    expect(cancelEventRes.body.data.event.status).toBe(EventStatus.CANCELLED);

    // Event cancellation must not alter or delete customer booking records
    const storedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(storedBooking?.status).toBe(BookingStatus.CONFIRMED);
  });

  it.each([
    [EventStatus.CANCELLED, EventStatus.PUBLISHED],
    [EventStatus.CANCELLED, EventStatus.DRAFT],
    [EventStatus.CANCELLED, EventStatus.COMPLETED],
    [EventStatus.COMPLETED, EventStatus.PUBLISHED],
    [EventStatus.COMPLETED, EventStatus.DRAFT],
    [EventStatus.COMPLETED, EventStatus.CANCELLED],
    [EventStatus.DRAFT, EventStatus.COMPLETED],
    [EventStatus.DRAFT, EventStatus.DRAFT],
    [EventStatus.PUBLISHED, EventStatus.DRAFT],
    [EventStatus.PUBLISHED, EventStatus.PUBLISHED],
  ])('rejects invalid transition %s -> %s with 409', async (fromStatus, toStatus) => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const event = await createEventRecord(admin.id, { status: fromStatus });

    const response = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: toStatus });

    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('rejects status changes when inventory invariant totalSeats = availableSeats + confirmedBookingTickets is violated', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: customer } = await createUserAndToken('buyer@example.com', Role.USER);

    // Corrupted inventory: totalSeats 50, availableSeats 50, confirmed 10 (50 !== 50 + 10)
    const event = await createEventRecord(admin.id, {
      status: EventStatus.DRAFT,
      totalSeats: 50,
      availableSeats: 50,
    });
    await prisma.booking.create({
      data: {
        eventId: event.id,
        userId: customer.id,
        ticketCount: 10,
        unitPricePaise: 120000n,
        totalPricePaise: 1200000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const response = await request(app)
      .patch(`${EVENTS_ENDPOINT}/${event.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: EventStatus.PUBLISHED });

    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('INVENTORY_INVARIANT_VIOLATION');
  });
});
