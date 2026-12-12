import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const EVENTS_ENDPOINT = '/api/v1/events';

function offsetDate(hoursOffset: number): Date {
  return new Date(Date.now() + hoursOffset * 60 * 60 * 1000);
}

describe('POST /api/v1/events/:id/book', () => {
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
      data: { name: 'Booking Test User', email, passwordHash, role },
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
      ticketPricePaise: bigint;
      totalSeats: number;
      availableSeats: number;
      deletedAt: Date | null;
    }> = {},
  ) {
    const totalSeats = overrides.totalSeats ?? 50;
    return prisma.event.create({
      data: {
        code: overrides.code ?? `EVT-BK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Tixora Live Concert',
        description: 'Live booking test event description.',
        venue: 'National Stadium',
        category: 'Music',
        eventDateTime: overrides.eventDateTime ?? offsetDate(48),
        ticketPricePaise: overrides.ticketPricePaise ?? 150000n,
        totalSeats,
        availableSeats: overrides.availableSeats ?? totalSeats,
        status: overrides.status ?? EventStatus.PUBLISHED,
        createdById,
        deletedAt: overrides.deletedAt ?? null,
      },
    });
  }

  it('rejects unauthenticated requests (401) and non-USER roles such as ADMIN (403)', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const event = await createEventRecord(admin.id);

    const unauthRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .send({ ticketCount: 2 });
    expect(unauthRes.status).toBe(401);

    const adminRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ticketCount: 2 });
    expect(adminRes.status).toBe(403);
    expect(adminRes.body.error?.code).toBe('FORBIDDEN');
  });

  it('validates event UUID and enforces integer ticketCount between 1 and 10', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: userToken } = await createUserAndToken('buyer@example.com', Role.USER);
    const event = await createEventRecord(admin.id, { totalSeats: 50 });

    const invalidUuidRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/not-a-uuid/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ ticketCount: 1 });
    expect(invalidUuidRes.status).toBe(400);
    expect(invalidUuidRes.body.error?.code).toBe('VALIDATION_ERROR');

    for (const invalidCount of [0, -1, 11, 1.5, '2', null, undefined]) {
      const res = await request(app)
        .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send(invalidCount === undefined ? {} : { ticketCount: invalidCount });
      expect(res.status).toBe(400);
      expect(res.body.error?.code).toBe('VALIDATION_ERROR');
    }

    const minRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ ticketCount: 1 });
    expect(minRes.status).toBe(201);

    const maxRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ ticketCount: 10 });
    expect(maxRes.status).toBe(201);

    const updatedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(updatedEvent.availableSeats).toBe(39);
  });

  it('rejects missing, archived, unpublished, and already-started past events', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: userToken } = await createUserAndToken('buyer@example.com', Role.USER);

    const missingId = '550e8400-e29b-41d4-a716-446655440000';
    const archived = await createEventRecord(admin.id, { deletedAt: new Date() });
    const draft = await createEventRecord(admin.id, { status: EventStatus.DRAFT });
    const cancelled = await createEventRecord(admin.id, { status: EventStatus.CANCELLED });
    const completed = await createEventRecord(admin.id, { status: EventStatus.COMPLETED });
    const past = await createEventRecord(admin.id, { eventDateTime: offsetDate(-2) });

    const missingRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${missingId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ ticketCount: 2 });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error?.code).toBe('EVENT_NOT_FOUND');

    const archivedRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${archived.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ ticketCount: 2 });
    expect(archivedRes.status).toBe(404);
    expect(archivedRes.body.error?.code).toBe('EVENT_NOT_FOUND');

    for (const evt of [draft, cancelled, completed]) {
      const res = await request(app)
        .post(`${EVENTS_ENDPOINT}/${evt.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ ticketCount: 2 });
      expect(res.status).toBe(409);
      expect(res.body.error?.code).toBe('EVENT_NOT_BOOKABLE');
    }

    const pastRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${past.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ ticketCount: 2 });
    expect(pastRes.status).toBe(409);
    expect(pastRes.body.error?.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('rejects insufficient available seats without altering inventory or creating a booking', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: userToken } = await createUserAndToken('buyer@example.com', Role.USER);
    const event = await createEventRecord(admin.id, { totalSeats: 10 });

    const seedBookingRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ ticketCount: 7 });
    expect(seedBookingRes.status).toBe(201);

    const res = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ ticketCount: 4 });

    expect(res.status).toBe(409);
    expect(res.body.error?.code).toBe('INSUFFICIENT_SEATS');

    const refreshed = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(refreshed.availableSeats).toBe(3);

    const bookingsCount = await prisma.booking.count({ where: { eventId: event.id } });
    expect(bookingsCount).toBe(1);
  });

  it('computes BIGINT paise snapshots server-side, ignores client price/status/user overrides, generates unique booking references, and preserves inventory invariant', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: buyer, token: buyerToken } = await createUserAndToken(
      'buyer@example.com',
      Role.USER,
    );
    const { user: otherUser } = await createUserAndToken('other@example.com', Role.USER);

    const event = await createEventRecord(admin.id, {
      ticketPricePaise: 249950n,
      totalSeats: 20,
    });

    const firstRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        ticketCount: 3,
        unitPrice: 1,
        totalPrice: 1,
        status: BookingStatus.CANCELLED,
        userId: otherUser.id,
        bookingReference: 'FAKE-REF',
      });

    expect(firstRes.status).toBe(201);
    expect(firstRes.body.success).toBe(true);
    expect(firstRes.body.message).toBe('Booking confirmed successfully');

    const firstBooking = firstRes.body.data?.booking;
    expect(firstBooking).toBeDefined();
    expect(typeof firstBooking.id).toBe('string');
    expect(firstBooking.bookingReference).toMatch(/^BKG-\d{4}-[A-Z0-9]+$/);
    expect(firstBooking.bookingReference).not.toBe('FAKE-REF');
    expect(firstBooking.eventId).toBe(event.id);
    expect(firstBooking.userId).toBe(buyer.id);
    expect(firstBooking.ticketCount).toBe(3);
    expect(firstBooking.unitPrice).toBe('249950');
    expect(firstBooking.totalPrice).toBe('749850');
    expect(firstBooking.status).toBe(BookingStatus.CONFIRMED);
    expect(firstBooking.event).toMatchObject({
      id: event.id,
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      status: EventStatus.PUBLISHED,
    });

    const secondRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ ticketCount: 2 });

    expect(secondRes.status).toBe(201);
    expect(secondRes.body.data.booking.bookingReference).not.toBe(firstBooking.bookingReference);

    const updatedEvent = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    const confirmedAggregate = await prisma.booking.aggregate({
      where: { eventId: event.id, status: BookingStatus.CONFIRMED },
      _sum: { ticketCount: true },
    });
    const confirmedTickets = confirmedAggregate._sum.ticketCount ?? 0;

    expect(confirmedTickets).toBe(5);
    expect(updatedEvent.availableSeats).toBe(15);
    expect(updatedEvent.totalSeats).toBe(updatedEvent.availableSeats + confirmedTickets);
  });
});
