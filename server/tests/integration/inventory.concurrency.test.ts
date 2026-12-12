import { BookingStatus, EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import * as bookingsRepository from '../../src/modules/bookings/bookings.repository.js';
import * as inventoryService from '../../src/modules/inventory/inventory.service.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

const EVENTS_ENDPOINT = '/api/v1/events';
const BOOKINGS_ENDPOINT = '/api/v1/bookings';

function offsetHours(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

describe('Inventory integrity, lock ordering, DB time, and mixed concurrency', () => {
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
      data: { name: 'Integrity Test User', email, passwordHash: sharedPasswordHash, role },
    });
    const token = signAccessToken({ userId: user.id, role });
    return { user, token };
  }

  async function assertInventoryInvariant(eventId: string) {
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    const confirmedAgg = await prisma.booking.aggregate({
      where: { eventId, status: BookingStatus.CONFIRMED },
      _sum: { ticketCount: true },
    });
    const confirmedTickets = confirmedAgg._sum.ticketCount ?? 0;

    expect(event.availableSeats).toBeGreaterThanOrEqual(0);
    expect(event.availableSeats).toBeLessThanOrEqual(event.totalSeats);
    expect(event.totalSeats).toBe(event.availableSeats + confirmedTickets);
    return { event, confirmedTickets };
  }

  it('enforces Event-before-Booking lock order during booking cancellation', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: buyer, token: buyerToken } = await createUserAndToken(
      'buyer@example.com',
      Role.USER,
    );

    const event = await prisma.event.create({
      data: {
        code: 'EVT-LOCK-001',
        name: 'Lock Ordering Event',
        description: 'Verify Event row is locked before Booking row during cancellation.',
        venue: 'Main Arena',
        category: 'Music',
        eventDateTime: offsetHours(48),
        ticketPricePaise: 100000n,
        totalSeats: 20,
        availableSeats: 17,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });
    const booking = await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-LOCKORD1',
        eventId: event.id,
        userId: buyer.id,
        ticketCount: 3,
        unitPricePaise: 100000n,
        totalPricePaise: 300000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const callOrder: string[] = [];
    const origLockEvent = inventoryService.lockEventForBooking;
    const origLockBooking = bookingsRepository.lockBookingForUpdate;

    vi.spyOn(inventoryService, 'lockEventForBooking').mockImplementation(async (tx, id) => {
      callOrder.push(`event:${id}`);
      return origLockEvent(tx, id);
    });
    vi.spyOn(bookingsRepository, 'lockBookingForUpdate').mockImplementation(async (tx, id) => {
      callOrder.push(`booking:${id}`);
      return origLockBooking(tx, id);
    });

    const res = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(res.status).toBe(200);
    expect(callOrder).toEqual([`event:${event.id}`, `booking:${booking.id}`]);
    await assertInventoryInvariant(event.id);
  });

  it('preserves totalSeats = availableSeats + SUM(confirmed) under concurrent bookings, cancellations, and capacity updates', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const buyers = await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        createUserAndToken(`buyer${index}@example.com`, Role.USER),
      ),
    );

    const event = await prisma.event.create({
      data: {
        code: 'EVT-MIXED-001',
        name: 'Mixed Concurrency Stress Event',
        description: 'Concurrent booking, cancellation, add-seats, and capacity updates.',
        venue: 'Grand Arena',
        category: 'Music',
        eventDateTime: offsetHours(72),
        ticketPricePaise: 125000n,
        totalSeats: 16,
        availableSeats: 11,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });

    // Seed an existing 5-ticket confirmed booking for buyer[0]
    const seededBooking = await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-MIXSEED1',
        eventId: event.id,
        userId: buyers[0]!.user.id,
        ticketCount: 5,
        unitPricePaise: 125000n,
        totalPricePaise: 625000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    const concurrentRequests = [
      // 5 concurrent bookings for 3 seats each (15 seats requested)
      ...buyers
        .slice(1)
        .map(({ token }) =>
          request(app)
            .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
            .set('Authorization', `Bearer ${token}`)
            .send({ ticketCount: 3 }),
        ),
      // Concurrent cancellation of the seeded 5-seat booking
      request(app)
        .post(`${BOOKINGS_ENDPOINT}/${seededBooking.id}/cancel`)
        .set('Authorization', `Bearer ${buyers[0]!.token}`),
      // Two concurrent add-seats (+4 each)
      request(app)
        .post(`${EVENTS_ENDPOINT}/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ additionalSeats: 4 }),
      request(app)
        .post(`${EVENTS_ENDPOINT}/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ additionalSeats: 4 }),
      // Concurrent capacity adjustment attempt (may return 200 or 409 depending on ordering vs bookings)
      request(app)
        .patch(`${EVENTS_ENDPOINT}/${event.id}/capacity`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 18 }),
    ];

    const responses = await Promise.all(concurrentRequests);
    for (const res of responses) {
      expect([200, 201, 409]).toContain(res.status);
    }

    const { event: settled, confirmedTickets } = await assertInventoryInvariant(event.id);
    expect(settled.totalSeats).toBeGreaterThanOrEqual(confirmedTickets);
  });

  it('rolls back metadata and inventory changes completely when a capacity transaction fails', async () => {
    const { user: admin, token: adminToken } = await createUserAndToken(
      'admin@example.com',
      Role.ADMIN,
    );
    const { user: buyer } = await createUserAndToken('buyer@example.com', Role.USER);

    const event = await prisma.event.create({
      data: {
        code: 'EVT-ROLL-001',
        name: 'Original Event Name',
        description: 'Rollback verification event description.',
        venue: 'Main Arena',
        category: 'Music',
        eventDateTime: offsetHours(30),
        ticketPricePaise: 100000n,
        totalSeats: 20,
        availableSeats: 5,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });
    await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-ROLLCHK1',
        eventId: event.id,
        userId: buyer.id,
        ticketCount: 15,
        unitPricePaise: 100000n,
        totalPricePaise: 1500000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    // Metadata update + capacity < confirmedTickets must roll back both name and seats
    const failPutRes = await request(app)
      .put(`${EVENTS_ENDPOINT}/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Should Not Persist',
        totalSeats: 10,
      });

    expect(failPutRes.status).toBe(409);
    expect(failPutRes.body.error?.code).toBe('INSUFFICIENT_CAPACITY');

    const { event: unchanged } = await assertInventoryInvariant(event.id);
    expect(unchanged.name).toBe('Original Event Name');
    expect(unchanged.totalSeats).toBe(20);
    expect(unchanged.availableSeats).toBe(5);
  });

  it('validates event start time against PostgreSQL database clock rather than Node Date.now()', async () => {
    const { user: admin } = await createUserAndToken('admin@example.com', Role.ADMIN);
    const { user: buyer, token: buyerToken } = await createUserAndToken(
      'buyer@example.com',
      Role.USER,
    );

    const event = await prisma.event.create({
      data: {
        code: 'EVT-DBCLK-001',
        name: 'Database Clock Event',
        description: 'Event start validation uses PostgreSQL NOW() after locking.',
        venue: 'Main Arena',
        category: 'Music',
        eventDateTime: offsetHours(10),
        ticketPricePaise: 100000n,
        totalSeats: 20,
        availableSeats: 18,
        status: EventStatus.PUBLISHED,
        createdById: admin.id,
      },
    });
    const booking = await prisma.booking.create({
      data: {
        bookingReference: 'BKG-2026-DBCLK01',
        eventId: event.id,
        userId: buyer.id,
        ticketCount: 2,
        unitPricePaise: 100000n,
        totalPricePaise: 200000n,
        status: BookingStatus.CONFIRMED,
      },
    });

    // Move DB event_date_time 5 seconds into the past relative to PostgreSQL NOW()
    await prisma.$executeRaw`
      UPDATE events
      SET event_date_time = (NOW() AT TIME ZONE 'UTC') - INTERVAL '5 seconds'
      WHERE id = ${event.id}
    `;

    // Even if Node's Date.now() is skewed 10 days earlier, DB time rejects booking & cancellation
    const tenDaysEarlierMs = Date.now() - 10 * 24 * 60 * 60 * 1000;
    vi.spyOn(Date, 'now').mockReturnValue(tenDaysEarlierMs);

    const bookRes = await request(app)
      .post(`${EVENTS_ENDPOINT}/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ ticketCount: 1 });
    expect(bookRes.status).toBe(409);
    expect(bookRes.body.error?.code).toBe('EVENT_ALREADY_STARTED');

    const cancelRes = await request(app)
      .post(`${BOOKINGS_ENDPOINT}/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(cancelRes.status).toBe(409);
    expect(cancelRes.body.error?.code).toBe('EVENT_ALREADY_STARTED');

    await assertInventoryInvariant(event.id);
  });
});
