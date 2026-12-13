import { EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { hashPassword } from '../../src/utils/password.js';

const EVENTS_ENDPOINT = '/api/v1/events';

function offsetDate(daysOffset: number, hoursOffset = 0): Date {
  return new Date(Date.now() + (daysOffset * 24 + hoursOffset) * 60 * 60 * 1000);
}

describe('GET /api/v1/events', () => {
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

  async function createAdminUser() {
    const passwordHash = await hashPassword('StrongPassword1!');
    return prisma.user.create({
      data: {
        name: 'Discovery Admin',
        email: 'discovery.admin@example.com',
        passwordHash,
        role: Role.ADMIN,
      },
    });
  }

  async function seedEvent(
    createdById: string,
    overrides: Partial<{
      code: string;
      name: string;
      status: EventStatus;
      eventDateTime: Date;
      ticketPricePaise: bigint;
      deletedAt: Date | null;
      totalSeats: number;
      availableSeats: number;
    }> = {},
  ) {
    const totalSeats = overrides.totalSeats ?? 100;
    return prisma.event.create({
      data: {
        code: overrides.code ?? `EVT-LIST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: overrides.name ?? 'Public Discovery Event',
        description: 'Public discovery test event description.',
        venue: 'Grand Arena',
        category: 'Music',
        eventDateTime: overrides.eventDateTime ?? offsetDate(10),
        ticketPricePaise: overrides.ticketPricePaise ?? 250000n,
        totalSeats,
        availableSeats: overrides.availableSeats ?? totalSeats,
        status: overrides.status ?? EventStatus.PUBLISHED,
        createdById,
        deletedAt: overrides.deletedAt ?? null,
      },
    });
  }

  it('allows public access without auth, returns only published non-archived future events, and serializes ticketPrice as string', async () => {
    const admin = await createAdminUser();

    const visibleEvent = await seedEvent(admin.id, {
      code: 'EVT-VISIBLE',
      name: 'Visible Future Published Event',
      status: EventStatus.PUBLISHED,
      eventDateTime: offsetDate(5),
      ticketPricePaise: 199900n,
      totalSeats: 200,
      availableSeats: 150,
    });

    // Should all be excluded
    await seedEvent(admin.id, { code: 'EVT-DRAFT', status: EventStatus.DRAFT });
    await seedEvent(admin.id, { code: 'EVT-CANCELLED', status: EventStatus.CANCELLED });
    await seedEvent(admin.id, { code: 'EVT-COMPLETED', status: EventStatus.COMPLETED });
    await seedEvent(admin.id, {
      code: 'EVT-ARCHIVED',
      status: EventStatus.PUBLISHED,
      deletedAt: new Date(),
    });
    await seedEvent(admin.id, {
      code: 'EVT-PAST',
      status: EventStatus.PUBLISHED,
      eventDateTime: offsetDate(-1),
    });

    const response = await request(app).get(EVENTS_ENDPOINT);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.events).toHaveLength(1);

    const returned = response.body.data.events[0];
    expect(returned).toMatchObject({
      id: visibleEvent.id,
      code: 'EVT-VISIBLE',
      name: 'Visible Future Published Event',
      ticketPrice: '199900',
      totalSeats: 200,
      availableSeats: 150,
      status: EventStatus.PUBLISHED,
    });
    expect(typeof returned.ticketPrice).toBe('string');
    expect(returned).not.toHaveProperty('createdById');
    expect(returned).not.toHaveProperty('deletedAt');
    expect(returned).not.toHaveProperty('createdAt');
    expect(returned).not.toHaveProperty('updatedAt');
  });

  it('returns empty list and zeroed pagination metadata when no matching events exist', async () => {
    const response = await request(app).get(EVENTS_ENDPOINT);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      events: [],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
  });

  it('paginates with default page=1, limit=10, supports max limit=100, and handles out-of-range pages', async () => {
    const admin = await createAdminUser();

    for (let i = 1; i <= 15; i += 1) {
      await seedEvent(admin.id, {
        code: `EVT-PAGE-${String(i).padStart(2, '0')}`,
        name: `Paged Event ${i}`,
        eventDateTime: offsetDate(i),
      });
    }

    const page1Res = await request(app).get(EVENTS_ENDPOINT);
    expect(page1Res.status).toBe(200);
    expect(page1Res.body.data.events).toHaveLength(10);
    expect(page1Res.body.data.pagination).toEqual({
      page: 1,
      limit: 10,
      totalItems: 15,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const page2Res = await request(app).get(`${EVENTS_ENDPOINT}?page=2&limit=10`);
    expect(page2Res.status).toBe(200);
    expect(page2Res.body.data.events).toHaveLength(5);
    expect(page2Res.body.data.pagination).toEqual({
      page: 2,
      limit: 10,
      totalItems: 15,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });

    const page3Res = await request(app).get(`${EVENTS_ENDPOINT}?page=3&limit=10`);
    expect(page3Res.status).toBe(200);
    expect(page3Res.body.data.events).toHaveLength(0);
    expect(page3Res.body.data.pagination).toEqual({
      page: 3,
      limit: 10,
      totalItems: 15,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });

    const maxLimitRes = await request(app).get(`${EVENTS_ENDPOINT}?page=1&limit=100`);
    expect(maxLimitRes.status).toBe(200);
    expect(maxLimitRes.body.data.events).toHaveLength(15);
    expect(maxLimitRes.body.data.pagination.limit).toBe(100);
  });

  it.each([
    ['page=0'],
    ['page=-1'],
    ['page=abc'],
    ['page=1.5'],
    ['limit=0'],
    ['limit=-5'],
    ['limit=101'],
    ['limit=xyz'],
  ])('returns 400 validation error for invalid pagination query (%s)', async (queryString) => {
    const response = await request(app).get(`${EVENTS_ENDPOINT}?${queryString}`);

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });

  it('supports the exact homepage discovery query (page=1&limit=6&sortBy=eventDateTime&sortOrder=asc) and emits X-Request-Id', async () => {
    const admin = await createAdminUser();
    const earlier = await seedEvent(admin.id, {
      code: 'EVT-HOME-1',
      name: 'Earlier Concert',
      eventDateTime: offsetDate(2),
      ticketPricePaise: 149900n,
    });
    const later = await seedEvent(admin.id, {
      code: 'EVT-HOME-2',
      name: 'Later Concert',
      eventDateTime: offsetDate(5),
      ticketPricePaise: 299900n,
    });

    const response = await request(app).get(
      `${EVENTS_ENDPOINT}?page=1&limit=6&sortBy=eventDateTime&sortOrder=asc`,
    );

    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBeTruthy();
    expect(response.body.data.events.map((e: { id: string }) => e.id)).toEqual([
      earlier.id,
      later.id,
    ]);
    expect(response.body.data.pagination.limit).toBe(6);
  });
});
