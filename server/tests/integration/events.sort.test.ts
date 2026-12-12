import { EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { hashPassword } from '../../src/utils/password.js';

const LIST_ENDPOINT = '/api/v1/events';
const SEARCH_ENDPOINT = '/api/v1/events/search';

function futureDate(daysAhead: number): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('Sorting on GET /api/v1/events and GET /api/v1/events/search', () => {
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

  async function createAdmin() {
    const passwordHash = await hashPassword('StrongPassword1!');
    return prisma.user.create({
      data: {
        name: 'Sort Admin',
        email: 'sort.admin@example.com',
        passwordHash,
        role: Role.ADMIN,
      },
    });
  }

  async function seedSortableEvents() {
    const admin = await createAdmin();

    await prisma.event.createMany({
      data: [
        {
          code: 'SORT-CHARLIE',
          name: 'Charlie Acoustic',
          description: 'Acoustic session.',
          venue: 'Venue C',
          category: 'Music',
          eventDateTime: futureDate(30),
          ticketPricePaise: 200000n,
          totalSeats: 100,
          availableSeats: 100,
          status: EventStatus.PUBLISHED,
          createdById: admin.id,
        },
        {
          code: 'SORT-ALPHA',
          name: 'Alpha Festival',
          description: 'Festival event.',
          venue: 'Venue A',
          category: 'Music',
          eventDateTime: futureDate(10),
          ticketPricePaise: 500000n,
          totalSeats: 100,
          availableSeats: 100,
          status: EventStatus.PUBLISHED,
          createdById: admin.id,
        },
        {
          code: 'SORT-BRAVO',
          name: 'Bravo Concert',
          description: 'Concert night.',
          venue: 'Venue B',
          category: 'Music',
          eventDateTime: futureDate(20),
          ticketPricePaise: 100000n,
          totalSeats: 100,
          availableSeats: 100,
          status: EventStatus.PUBLISHED,
          createdById: admin.id,
        },
      ],
    });
  }

  it('defaults to eventDateTime ASC and supports sorting by ticketPrice and name (ASC/DESC) on list and search', async () => {
    await seedSortableEvents();

    const defaultList = await request(app).get(LIST_ENDPOINT);
    expect(defaultList.status).toBe(200);
    expect(defaultList.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SORT-ALPHA',
      'SORT-BRAVO',
      'SORT-CHARLIE',
    ]);

    const priceAsc = await request(app).get(`${LIST_ENDPOINT}?sortBy=ticketPrice&sortOrder=ASC`);
    expect(priceAsc.status).toBe(200);
    expect(priceAsc.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SORT-BRAVO',
      'SORT-CHARLIE',
      'SORT-ALPHA',
    ]);

    const priceDescSearch = await request(app).get(
      `${SEARCH_ENDPOINT}?category=Music&sortBy=ticketPrice&sortOrder=DESC`,
    );
    expect(priceDescSearch.status).toBe(200);
    expect(priceDescSearch.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SORT-ALPHA',
      'SORT-CHARLIE',
      'SORT-BRAVO',
    ]);

    const nameDescList = await request(app).get(`${LIST_ENDPOINT}?sortBy=name&sortOrder=desc`);
    expect(nameDescList.status).toBe(200);
    expect(nameDescList.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SORT-CHARLIE',
      'SORT-BRAVO',
      'SORT-ALPHA',
    ]);

    const dateDescSearch = await request(app).get(
      `${SEARCH_ENDPOINT}?category=Music&sortBy=eventDateTime&sortOrder=DESC`,
    );
    expect(dateDescSearch.status).toBe(200);
    expect(dateDescSearch.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SORT-CHARLIE',
      'SORT-BRAVO',
      'SORT-ALPHA',
    ]);
  });

  it('ensures stable deterministic pagination when primary sort keys tie', async () => {
    const admin = await createAdmin();
    const sharedDate = futureDate(15);

    const ids = [
      '10000000-0000-4000-8000-000000000004',
      '10000000-0000-4000-8000-000000000001',
      '10000000-0000-4000-8000-000000000003',
      '10000000-0000-4000-8000-000000000002',
    ];

    for (let i = 0; i < ids.length; i += 1) {
      await prisma.event.create({
        data: {
          id: ids[i],
          code: `TIE-${i + 1}`,
          name: 'Identical Name Event',
          description: 'Tie-breaker pagination test event.',
          venue: 'Shared Venue',
          category: 'Music',
          eventDateTime: sharedDate,
          ticketPricePaise: 100000n,
          totalSeats: 100,
          availableSeats: 100,
          status: EventStatus.PUBLISHED,
          createdById: admin.id,
        },
      });
    }

    const page1 = await request(app).get(
      `${SEARCH_ENDPOINT}?category=Music&sortBy=ticketPrice&sortOrder=DESC&page=1&limit=2`,
    );
    const page2 = await request(app).get(
      `${SEARCH_ENDPOINT}?category=Music&sortBy=ticketPrice&sortOrder=DESC&page=2&limit=2`,
    );

    expect(page1.status).toBe(200);
    expect(page2.status).toBe(200);

    const page1Ids = page1.body.data.events.map((e: { id: string }) => e.id);
    const page2Ids = page2.body.data.events.map((e: { id: string }) => e.id);
    expect([...page1Ids, ...page2Ids]).toEqual([...ids].sort());
  });

  it.each([
    [`${LIST_ENDPOINT}?sortBy=createdById`],
    [`${LIST_ENDPOINT}?sortBy=deletedAt`],
    [`${LIST_ENDPOINT}?sortBy=totalSeats`],
    [`${LIST_ENDPOINT}?sortBy=id`],
    [`${LIST_ENDPOINT}?sortOrder=RANDOM`],
    [`${SEARCH_ENDPOINT}?sortBy=passwordHash`],
    [`${SEARCH_ENDPOINT}?sortOrder=UP`],
  ])('rejects disallowed sort parameters (%s) with 400 validation error', async (url) => {
    const response = await request(app).get(url);

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });
});
