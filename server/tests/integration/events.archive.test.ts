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

describe('DELETE /api/v1/events/:id', () => {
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
      data: { name: 'Archive Test User', email, passwordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  async function createEventRecord(createdById: string, status: EventStatus = EventStatus.DRAFT) {
    return prisma.event.create({
      data: {
        code: `EVT-ARCH-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Archive Test Event',
        description: 'Event created for archive testing.',
        venue: 'Main Hall',
        category: 'Tech',
        eventDateTime: futureDate(20),
        ticketPricePaise: 100000n,
        totalSeats: 100,
        availableSeats: 100,
        status,
        createdById,
      },
    });
  }

  it('rejects unauthenticated (401) and non-admin USER (403) requests', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { token: userToken } = await createUserAndToken('customer@example.com', Role.USER);
    const event = await createEventRecord(admin.id);

    const unauthRes = await request(app).delete(`${EVENTS_ENDPOINT}/${event.id}`);
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await request(app)
      .delete(`${EVENTS_ENDPOINT}/${event.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);
  });

  it('validates UUID parameter and returns 404 for missing events', async () => {
    const { token } = await createUserAndToken('admin@example.com', Role.ADMIN);

    const invalidUuidRes = await request(app)
      .delete(`${EVENTS_ENDPOINT}/not-a-uuid`)
      .set('Authorization', `Bearer ${token}`);
    expect(invalidUuidRes.status).toBe(400);
    expect(invalidUuidRes.body.error?.code).toBe('VALIDATION_ERROR');

    const missingRes = await request(app)
      .delete(`${EVENTS_ENDPOINT}/00000000-0000-4000-8000-000000000001`)
      .set('Authorization', `Bearer ${token}`);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error?.code).toBe('EVENT_NOT_FOUND');
  });

  it('soft-deletes an event with deletedAt, preserves cancelled booking history, and returns 404 on repeat archive', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: customer } = await createUserAndToken('buyer@example.com', Role.USER);
    const event = await createEventRecord(admin.id, EventStatus.PUBLISHED);

    const cancelledBooking = await prisma.booking.create({
      data: {
        eventId: event.id,
        userId: customer.id,
        ticketCount: 2,
        unitPricePaise: 100000n,
        totalPricePaise: 200000n,
        status: BookingStatus.CANCELLED,
      },
    });

    const archiveRes = await request(app)
      .delete(`${EVENTS_ENDPOINT}/${event.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.success).toBe(true);
    expect(archiveRes.body.message).toBe('Event archived successfully');
    expect(archiveRes.body.data.event.id).toBe(event.id);
    expect(typeof archiveRes.body.data.event.deletedAt).toBe('string');

    // Record is not physically deleted and historical booking FK remains intact
    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent).not.toBeNull();
    expect(storedEvent?.deletedAt).not.toBeNull();

    const storedBooking = await prisma.booking.findUnique({ where: { id: cancelledBooking.id } });
    expect(storedBooking).not.toBeNull();
    expect(storedBooking?.eventId).toBe(event.id);

    // Repeated archive request returns consistent 404
    const repeatRes = await request(app)
      .delete(`${EVENTS_ENDPOINT}/${event.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(repeatRes.status).toBe(404);
    expect(repeatRes.body.error?.code).toBe('EVENT_NOT_FOUND');
  });

  it('rejects archiving an event that has confirmed bookings with 409 Conflict', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: customer } = await createUserAndToken('buyer@example.com', Role.USER);
    const event = await createEventRecord(admin.id, EventStatus.PUBLISHED);

    await prisma.booking.create({
      data: {
        eventId: event.id,
        userId: customer.id,
        ticketCount: 3,
        unitPricePaise: 100000n,
        totalPricePaise: 300000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const response = await request(app)
      .delete(`${EVENTS_ENDPOINT}/${event.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(409);
    expect(response.body.error?.code).toBe('EVENT_HAS_CONFIRMED_BOOKINGS');

    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent?.deletedAt).toBeNull();
  });
});
