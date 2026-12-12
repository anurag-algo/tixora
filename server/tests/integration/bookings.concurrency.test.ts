import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import * as bookingsRepository from '../../src/modules/bookings/bookings.repository.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const EVENTS_ENDPOINT = '/api/v1/events';

function offsetDate(hoursOffset: number): Date {
  return new Date(Date.now() + hoursOffset * 60 * 60 * 1000);
}

describe('POST /api/v1/events/:id/book concurrency & idempotency', () => {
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

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();
    await disconnectPrisma();
  });

  async function createUserAndToken(email: string, role: Role = Role.USER) {
    const user = await prisma.user.create({
      data: { name: 'Concurrency User', email, passwordHash: sharedPasswordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  async function createPublishedEvent(createdById: string, totalSeats: number, codeSuffix: string) {
    return prisma.event.create({
      data: {
        code: `EVT-CON-${codeSuffix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        name: `Concurrency Event ${codeSuffix}`,
        description: 'Concurrency and idempotency integration test event.',
        venue: 'Main Arena',
        category: 'Music',
        eventDateTime: offsetDate(72),
        ticketPricePaise: 100000n,
        totalSeats,
        availableSeats: totalSeats,
        status: EventStatus.PUBLISHED,
        createdById,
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

    expect(event.availableSeats).toBeGreaterThanOrEqual(0);
    expect(event.totalSeats).toBe(event.availableSeats + confirmedTickets);
    return { event, confirmedTickets };
  }

  it('prevents overselling under concurrent booking bursts and preserves inventory invariant', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const event = await createPublishedEvent(admin.id, 7, 'BURST');

    const customers = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        createUserAndToken(`buyer${index}@example.com`, Role.USER),
      ),
    );

    const responses = await Promise.all(
      customers.map(({ token }) =>
        request(app)
          .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ ticketCount: 2 }),
      ),
    );

    const succeeded = responses.filter((res) => res.status === 201);
    const rejected = responses.filter((res) => res.status === 409);

    expect(succeeded).toHaveLength(3);
    expect(rejected).toHaveLength(7);
    for (const res of rejected) {
      expect(res.body.error?.code).toBe('INSUFFICIENT_SEATS');
    }

    const { event: refreshed, confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(confirmedTickets).toBe(6);
    expect(refreshed.availableSeats).toBe(1);
  });

  it('returns existing booking on duplicate Idempotency-Key + same payload without double decrementing inventory', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: buyerToken } = await createUserAndToken('buyer@example.com', Role.USER);
    const event = await createPublishedEvent(admin.id, 10, 'IDEMP1');
    const idempotencyKey = 'req-idemp-same-001';

    const firstRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({ ticketCount: 3 });

    expect(firstRes.status).toBe(201);
    const createdBooking = firstRes.body.data.booking;

    const replayRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({ ticketCount: 3 });

    expect(replayRes.status).toBe(200);
    expect(replayRes.body.success).toBe(true);
    expect(replayRes.body.data.booking).toEqual(createdBooking);

    const { event: refreshed, confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(confirmedTickets).toBe(3);
    expect(refreshed.availableSeats).toBe(7);

    const bookingCount = await prisma.booking.count({ where: { eventId: event.id } });
    expect(bookingCount).toBe(1);
  });

  it('handles concurrent duplicate Idempotency-Key requests safely without creating multiple bookings', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: buyerToken } = await createUserAndToken('buyer@example.com', Role.USER);
    const event = await createPublishedEvent(admin.id, 10, 'IDEMP-CONC');
    const idempotencyKey = 'req-idemp-concurrent-001';

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
          .set('Authorization', `Bearer ${buyerToken}`)
          .set('Idempotency-Key', idempotencyKey)
          .send({ ticketCount: 4 }),
      ),
    );

    const created = responses.filter((res) => res.status === 201);
    const replayed = responses.filter((res) => res.status === 200);

    expect(created).toHaveLength(1);
    expect(replayed).toHaveLength(4);

    const expectedBooking = created[0]?.body.data.booking;
    for (const res of replayed) {
      expect(res.body.data.booking).toEqual(expectedBooking);
    }

    const { event: refreshed, confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(confirmedTickets).toBe(4);
    expect(refreshed.availableSeats).toBe(6);
  });

  it('returns 409 Conflict when same Idempotency-Key is reused with different ticketCount or different event', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: buyerToken } = await createUserAndToken('buyer@example.com', Role.USER);
    const eventA = await createPublishedEvent(admin.id, 10, 'DIFF-A');
    const eventB = await createPublishedEvent(admin.id, 10, 'DIFF-B');
    const idempotencyKey = 'req-idemp-conflict-001';

    const firstRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${eventA.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({ ticketCount: 2 });
    expect(firstRes.status).toBe(201);

    const diffCountRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${eventA.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({ ticketCount: 5 });
    expect(diffCountRes.status).toBe(409);
    expect(diffCountRes.body.error?.code).toBe('IDEMPOTENCY_KEY_CONFLICT');

    const diffEventRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${eventB.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', idempotencyKey)
      .send({ ticketCount: 2 });
    expect(diffEventRes.status).toBe(409);
    expect(diffEventRes.body.error?.code).toBe('IDEMPOTENCY_KEY_CONFLICT');

    const { confirmedTickets: confirmedA } = await assertInventoryInvariant(eventA.id);
    const { confirmedTickets: confirmedB } = await assertInventoryInvariant(eventB.id);
    expect(confirmedA).toBe(2);
    expect(confirmedB).toBe(0);
  });

  it('scopes Idempotency-Key per user and rejects invalid blank keys with 400', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: buyerAToken } = await createUserAndToken('buyera@example.com', Role.USER);
    const { token: buyerBToken } = await createUserAndToken('buyerb@example.com', Role.USER);
    const event = await createPublishedEvent(admin.id, 10, 'SCOPE');

    const blankRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerAToken}`)
      .set('Idempotency-Key', '   ')
      .send({ ticketCount: 1 });
    expect(blankRes.status).toBe(400);
    expect(blankRes.body.error?.code).toBe('VALIDATION_ERROR');

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
        .set('Authorization', `Bearer ${buyerAToken}`)
        .set('Idempotency-Key', 'shared-client-key')
        .send({ ticketCount: 2 }),
      request(app)
        .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
        .set('Authorization', `Bearer ${buyerBToken}`)
        .set('Idempotency-Key', 'shared-client-key')
        .send({ ticketCount: 2 }),
    ]);

    expect(resA.status).toBe(201);
    expect(resB.status).toBe(201);
    expect(resA.body.data.booking.id).not.toBe(resB.body.data.booking.id);

    const { confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(confirmedTickets).toBe(4);
  });

  it('rolls back inventory decrement completely if booking insertion fails mid-transaction', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: buyerToken } = await createUserAndToken('buyer@example.com', Role.USER);
    const event = await createPublishedEvent(admin.id, 10, 'ROLLBACK');

    vi.spyOn(bookingsRepository, 'createBookingRecord').mockRejectedValueOnce(
      new Error('Simulated booking insert failure'),
    );

    const failedRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'rollback-retry-key')
      .send({ ticketCount: 4 });

    expect(failedRes.status).toBe(500);

    const afterFail = await assertInventoryInvariant(event.id);
    expect(afterFail.event.availableSeats).toBe(10);
    expect(afterFail.confirmedTickets).toBe(0);

    const retryRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .set('Idempotency-Key', 'rollback-retry-key')
      .send({ ticketCount: 4 });

    expect(retryRes.status).toBe(201);
    const afterRetry = await assertInventoryInvariant(event.id);
    expect(afterRetry.event.availableSeats).toBe(6);
    expect(afterRetry.confirmedTickets).toBe(4);
  });
});
