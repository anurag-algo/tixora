import { EventStatus, Role } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PRODUCTION_DEMO_EVENTS, seedProductionDemoEvents } from '../../prisma/seed.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { hashPassword } from '../../src/utils/password.js';

describe('production demo event seed script', () => {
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

  it('inserts realistic PUBLISHED upcoming Indian events idempotently without overwriting existing rows', async () => {
    const passwordHash = await hashPassword('OrganizerPass1!');
    const organizer = await prisma.user.create({
      data: {
        name: 'Seed Organizer',
        email: 'organizer@example.com',
        passwordHash,
        role: Role.ADMIN,
      },
    });

    const firstTemplate = PRODUCTION_DEMO_EVENTS[0]!;
    await prisma.event.create({
      data: {
        ...firstTemplate,
        name: 'Existing Custom Name Preserved',
        createdById: organizer.id,
      },
    });

    const firstRun = await seedProductionDemoEvents(prisma, organizer.id);
    expect(firstRun.insertedCount).toBe(PRODUCTION_DEMO_EVENTS.length - 1);
    expect(firstRun.skippedCount).toBe(1);

    const allEvents = await prisma.event.findMany({ orderBy: { code: 'asc' } });
    expect(allEvents).toHaveLength(PRODUCTION_DEMO_EVENTS.length);
    for (const ev of allEvents) {
      expect(ev.status).toBe(EventStatus.PUBLISHED);
      expect(ev.availableSeats).toBe(ev.totalSeats);
      expect(ev.eventDateTime.getTime()).toBeGreaterThan(Date.now());
      expect(ev.deletedAt).toBeNull();
    }

    const preserved = allEvents.find((e) => e.code === firstTemplate.code);
    expect(preserved?.name).toBe('Existing Custom Name Preserved');

    const secondRun = await seedProductionDemoEvents(prisma, organizer.id);
    expect(secondRun.insertedCount).toBe(0);
    expect(secondRun.skippedCount).toBe(PRODUCTION_DEMO_EVENTS.length);
  });
});
