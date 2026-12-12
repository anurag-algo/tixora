import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const EVENTS_ENDPOINT = '/api/v1/events';

function futureDate(daysAhead = 20): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('PUT /api/v1/events/:id', () => {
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
      data: { name: 'Test User', email, passwordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  async function createEventRecord(
    createdById: string,
    overrides: Partial<{
      code: string;
      totalSeats: number;
      availableSeats: number;
      ticketPricePaise: bigint;
      deletedAt: Date | null;
      status: EventStatus;
    }> = {},
  ) {
    const totalSeats = overrides.totalSeats ?? 100;
    return prisma.event.create({
      data: {
        code: overrides.code ?? 'EVT-UPDATE-001',
        name: 'Initial Event Name',
        description: 'Initial event description with sufficient length.',
        venue: 'Initial Venue',
        category: 'Conference',
        eventDateTime: futureDate(20),
        ticketPricePaise: overrides.ticketPricePaise ?? 150000n,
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
      .put(`${EVENTS_ENDPOINT}/${event.id}`)
      .send({ name: 'Updated Event' });
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .put(`${EVENTS_ENDPOINT}/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Updated Event' });
    expect(forbiddenRes.status).toBe(403);
  });

  it('returns 400 for invalid UUID parameter and 404 for missing or archived events', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const archivedEvent = await createEventRecord(admin.id, {
      code: 'EVT-ARCHIVED-1',
      deletedAt: new Date(),
    });

    const invalidUuidRes = await request(app)
      .put(`${EVENTS_ENDPOINT}/not-a-uuid`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Valid Name' });
    expect(invalidUuidRes.status).toBe(400);
    expect(invalidUuidRes.body.error?.code).toBe('VALIDATION_ERROR');

    const missingId = '00000000-0000-4000-8000-000000000001';
    const missingRes = await request(app)
      .put(`${EVENTS_ENDPOINT}/${missingId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Valid Name' });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error?.code).toBe('EVENT_NOT_FOUND');

    const archivedRes = await request(app)
      .put(`${EVENTS_ENDPOINT}/${archivedEvent.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Valid Name' });
    expect(archivedRes.status).toBe(404);
    expect(archivedRes.body.error?.code).toBe('EVENT_NOT_FOUND');
  });

  it('updates allowed fields, ignores forbidden availableSeats/status/createdById, and recalculates availableSeats', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: customer } = await createUserAndToken('buyer@example.com', Role.USER);

    // Event with 100 total, 25 confirmed booked tickets -> 75 available
    const event = await createEventRecord(admin.id, {
      totalSeats: 100,
      availableSeats: 75,
      ticketPricePaise: 100000n,
      status: EventStatus.PUBLISHED,
    });

    const booking = await prisma.booking.create({
      data: {
        eventId: event.id,
        userId: customer.id,
        ticketCount: 25,
        unitPricePaise: 100000n,
        totalPricePaise: 2500000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const newDate = futureDate(45).toISOString();
    const response = await request(app)
      .put(`${EVENTS_ENDPOINT}/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: '  evt-updated-2026 ',
        name: 'Updated Concert Name',
        venue: 'Updated Stadium',
        category: 'Live Music',
        eventDateTime: newDate,
        ticketPrice: 180000,
        totalSeats: 150,
        availableSeats: 999,
        status: EventStatus.CANCELLED,
        createdById: customer.id,
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Event updated successfully');

    const updated = response.body.data.event;
    expect(updated.code).toBe('EVT-UPDATED-2026');
    expect(updated.name).toBe('Updated Concert Name');
    expect(updated.venue).toBe('Updated Stadium');
    expect(updated.ticketPrice).toBe(180000);
    expect(updated.totalSeats).toBe(150);
    // Invariant: totalSeats (150) = availableSeats (125) + confirmedBookingTickets (25)
    expect(updated.availableSeats).toBe(125);
    expect(updated.status).toBe(EventStatus.PUBLISHED);
    expect(updated.createdById).toBe(admin.id);

    // Existing booking price snapshot must remain unchanged
    const storedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(storedBooking?.unitPricePaise).toBe(100000n);
    expect(storedBooking?.totalPricePaise).toBe(2500000n);
  });

  it('rejects shrinking totalSeats below confirmed booking tickets with 409 Conflict', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: customer } = await createUserAndToken('buyer@example.com', Role.USER);

    const event = await createEventRecord(admin.id, {
      totalSeats: 100,
      availableSeats: 70,
    });

    await prisma.booking.create({
      data: {
        eventId: event.id,
        userId: customer.id,
        ticketCount: 30,
        unitPricePaise: 150000n,
        totalPricePaise: 4500000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const response = await request(app)
      .put(`${EVENTS_ENDPOINT}/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ totalSeats: 25 });

    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('INSUFFICIENT_CAPACITY');

    const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
    expect(unchanged?.totalSeats).toBe(100);
    expect(unchanged?.availableSeats).toBe(70);
  });

  it('returns 409 Conflict when updating to an existing event code', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const eventA = await createEventRecord(admin.id, { code: 'EVT-ALPHA' });
    await createEventRecord(admin.id, { code: 'EVT-BETA' });

    const response = await request(app)
      .put(`${EVENTS_ENDPOINT}/${eventA.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'evt-beta' });

    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('EVENT_CODE_ALREADY_EXISTS');
  });

  it.each([
    ['empty body', {}],
    ['only forbidden field', { availableSeats: 50 }],
    ['past eventDateTime', { eventDateTime: '2020-01-01T00:00:00.000Z' }],
    ['zero capacity', { totalSeats: 0 }],
    ['negative price', { ticketPrice: -5 }],
  ])('returns 400 validation error for %s', async (_label, payload) => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const event = await createEventRecord(admin.id);

    const response = await request(app)
      .put(`${EVENTS_ENDPOINT}/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });
});
