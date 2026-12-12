import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { hashPassword } from '../../src/utils/password.js';

const EVENTS_ENDPOINT = '/api/v1/events';

function futureDate(daysAhead = 15): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('GET /api/v1/events/:id', () => {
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

  async function seedUsers() {
    const passwordHash = await hashPassword('StrongPassword1!');
    const admin = await prisma.user.create({
      data: {
        name: 'Detail Admin',
        email: 'detail.admin@example.com',
        passwordHash,
        role: Role.ADMIN,
      },
    });
    const customer = await prisma.user.create({
      data: {
        name: 'Detail Customer',
        email: 'detail.buyer@example.com',
        passwordHash,
        role: Role.USER,
      },
    });
    return { admin, customer };
  }

  async function seedEvent(
    createdById: string,
    overrides: Partial<{
      code: string;
      status: EventStatus;
      deletedAt: Date | null;
      totalSeats: number;
      availableSeats: number;
    }> = {},
  ) {
    const totalSeats = overrides.totalSeats ?? 100;
    return prisma.event.create({
      data: {
        code: overrides.code ?? `EVT-DTL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Public Detail Event',
        description: 'Detailed public event description.',
        venue: 'Grand Theatre',
        category: 'Theatre',
        eventDateTime: futureDate(15),
        ticketPricePaise: 350000n,
        totalSeats,
        availableSeats: overrides.availableSeats ?? totalSeats,
        status: overrides.status ?? EventStatus.PUBLISHED,
        createdById,
        deletedAt: overrides.deletedAt ?? null,
      },
    });
  }

  it('returns 400 validation error for invalid UUID', async () => {
    const response = await request(app).get(`${EVENTS_ENDPOINT}/not-a-uuid`);

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });

  it('returns 200 with public event info, availability, string paise price, and no internal or booking fields', async () => {
    const { admin, customer } = await seedUsers();
    const event = await seedEvent(admin.id, {
      code: 'DTL-PUB-01',
      totalSeats: 120,
      availableSeats: 115,
    });

    await prisma.booking.create({
      data: {
        eventId: event.id,
        userId: customer.id,
        ticketCount: 5,
        unitPricePaise: 350000n,
        totalPricePaise: 1750000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const response = await request(app).get(`${EVENTS_ENDPOINT}/${event.id}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Event details retrieved successfully');

    const details = response.body.data?.event;
    expect(details).toEqual({
      id: event.id,
      code: 'DTL-PUB-01',
      name: 'Public Detail Event',
      description: 'Detailed public event description.',
      venue: 'Grand Theatre',
      category: 'Theatre',
      eventDateTime: event.eventDateTime.toISOString(),
      ticketPrice: '350000',
      totalSeats: 120,
      availableSeats: 115,
      status: EventStatus.PUBLISHED,
    });

    expect(details).not.toHaveProperty('createdById');
    expect(details).not.toHaveProperty('deletedAt');
    expect(details).not.toHaveProperty('createdAt');
    expect(details).not.toHaveProperty('updatedAt');
    expect(details).not.toHaveProperty('bookings');
    expect(JSON.stringify(response.body)).not.toContain(customer.id);
    expect(JSON.stringify(response.body)).not.toContain(customer.email);
  });

  it('returns 404 for missing, archived, draft, cancelled, and completed events', async () => {
    const { admin } = await seedUsers();

    const archived = await seedEvent(admin.id, {
      status: EventStatus.PUBLISHED,
      deletedAt: new Date(),
    });
    const draft = await seedEvent(admin.id, { status: EventStatus.DRAFT });
    const cancelled = await seedEvent(admin.id, { status: EventStatus.CANCELLED });
    const completed = await seedEvent(admin.id, { status: EventStatus.COMPLETED });

    const missingId = '00000000-0000-4000-8000-000000000001';

    for (const id of [missingId, archived.id, draft.id, cancelled.id, completed.id]) {
      const response = await request(app).get(`${EVENTS_ENDPOINT}/${id}`);
      expect(response.status).toBe(404);
      expect(response.body.error?.code).toBe('EVENT_NOT_FOUND');
    }
  });
});
