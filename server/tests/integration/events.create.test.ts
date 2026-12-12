import { EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const EVENTS_ENDPOINT = '/api/v1/events';

function futureIsoDate(daysAhead = 14): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

describe('POST /api/v1/events', () => {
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

  function buildValidEventPayload(overrides: Record<string, unknown> = {}) {
    return {
      name: 'Coldplay Mumbai Concert',
      description: 'Live stadium concert featuring special guest artists and full light show.',
      venue: 'DY Patil Stadium, Navi Mumbai',
      category: 'Music',
      eventDateTime: futureIsoDate(30),
      ticketPrice: 250000,
      totalSeats: 500,
      ...overrides,
    };
  }

  it('rejects unauthenticated requests with 401 and non-admin USER requests with 403', async () => {
    const unauthRes = await request(app).post(EVENTS_ENDPOINT).send(buildValidEventPayload());
    expect(unauthRes.status).toBe(401);

    const { token: customerToken } = await createUserAndToken('customer@example.com', Role.USER);
    const forbiddenRes = await request(app)
      .post(EVENTS_ENDPOINT)
      .set('Authorization', `Bearer ${customerToken}`)
      .send(buildValidEventPayload());

    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error?.code).toBe('FORBIDDEN');
  });

  it('creates an event in DRAFT status with auto-generated code, availableSeats = totalSeats, and BIGINT paise price', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);

    const response = await request(app)
      .post(EVENTS_ENDPOINT)
      .set('Authorization', `Bearer ${token}`)
      .send(buildValidEventPayload());

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Event created successfully');

    const event = response.body.data?.event;
    expect(event).toBeDefined();
    expect(typeof event.id).toBe('string');
    expect(event.code).toMatch(/^EVT-[A-Z0-9-]+$/);
    expect(event.name).toBe('Coldplay Mumbai Concert');
    expect(event.ticketPrice).toBe(250000);
    expect(event.totalSeats).toBe(500);
    expect(event.availableSeats).toBe(500);
    expect(event.status).toBe(EventStatus.DRAFT);
    expect(event.createdById).toBe(admin.id);

    const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(storedEvent).not.toBeNull();
    expect(storedEvent?.ticketPricePaise).toBe(250000n);
    expect(storedEvent?.availableSeats).toBe(500);
    expect(storedEvent?.status).toBe(EventStatus.DRAFT);
    expect(storedEvent?.createdById).toBe(admin.id);
  });

  it('normalizes explicit event code, allows zero ticketPrice, and ignores forbidden client fields', async () => {
    const { user: admin, token } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const fakeCreatorId = '00000000-0000-0000-0000-000000000099';

    const response = await request(app)
      .post(EVENTS_ENDPOINT)
      .set('Authorization', `Bearer ${token}`)
      .send(
        buildValidEventPayload({
          code: '  tix-conf-2026  ',
          ticketPrice: 0,
          totalSeats: 120,
          availableSeats: 5,
          status: EventStatus.PUBLISHED,
          createdBy: fakeCreatorId,
          createdById: fakeCreatorId,
          role: Role.USER,
        }),
      );

    expect(response.status).toBe(201);
    expect(response.body.data.event.code).toBe('TIX-CONF-2026');
    expect(response.body.data.event.ticketPrice).toBe(0);
    expect(response.body.data.event.availableSeats).toBe(120);
    expect(response.body.data.event.status).toBe(EventStatus.DRAFT);
    expect(response.body.data.event.createdById).toBe(admin.id);
  });

  it('returns 409 Conflict when creating an event with a duplicate code', async () => {
    const { token } = await createUserAndToken('admin@example.com', Role.ADMIN);

    const firstRes = await request(app)
      .post(EVENTS_ENDPOINT)
      .set('Authorization', `Bearer ${token}`)
      .send(buildValidEventPayload({ code: 'SUMMIT-2026' }));
    expect(firstRes.status).toBe(201);

    const duplicateRes = await request(app)
      .post(EVENTS_ENDPOINT)
      .set('Authorization', `Bearer ${token}`)
      .send(buildValidEventPayload({ code: 'summit-2026', name: 'Duplicate Summit' }));

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.error?.code).toBe('EVENT_CODE_ALREADY_EXISTS');
  });

  it.each([
    ['missing required fields', {}],
    ['zero capacity', buildValidEventPayload({ totalSeats: 0 })],
    ['negative capacity', buildValidEventPayload({ totalSeats: -10 })],
    ['fractional capacity', buildValidEventPayload({ totalSeats: 10.5 })],
    ['negative price', buildValidEventPayload({ ticketPrice: -100 })],
    ['fractional price', buildValidEventPayload({ ticketPrice: 199.5 })],
    ['past eventDateTime', buildValidEventPayload({ eventDateTime: '2020-01-01T10:00:00.000Z' })],
    ['invalid eventDateTime', buildValidEventPayload({ eventDateTime: 'not-a-date' })],
    ['invalid code format', buildValidEventPayload({ code: 'bad code!' })],
  ])('returns 400 validation error for %s', async (_label, payload) => {
    const { token } = await createUserAndToken('admin@example.com', Role.ADMIN);

    const response = await request(app)
      .post(EVENTS_ENDPOINT)
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });
});
