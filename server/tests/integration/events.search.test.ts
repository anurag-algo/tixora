import { EventStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { hashPassword } from '../../src/utils/password.js';

const SEARCH_ENDPOINT = '/api/v1/events/search';

function futureDate(daysAhead: number): Date {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

describe('GET /api/v1/events/search', () => {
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

  async function seedCatalog() {
    const passwordHash = await hashPassword('StrongPassword1!');
    const admin = await prisma.user.create({
      data: {
        name: 'Search Admin',
        email: 'search.admin@example.com',
        passwordHash,
        role: Role.ADMIN,
      },
    });

    await prisma.event.createMany({
      data: [
        {
          code: 'SRCH-ROCK-MUM',
          name: 'Indie Rock Night Mumbai',
          description: 'Live indie rock bands performing.',
          venue: 'NSCI Dome Mumbai',
          category: 'Music',
          eventDateTime: futureDate(10),
          ticketPricePaise: 150000n,
          totalSeats: 200,
          availableSeats: 200,
          status: EventStatus.PUBLISHED,
          createdById: admin.id,
        },
        {
          code: 'SRCH-JAZZ-BLR',
          name: 'Bengaluru Jazz Evening',
          description: 'Acoustic jazz quartet concert.',
          venue: 'Phoenix Marketcity Bangalore',
          category: 'Music',
          eventDateTime: futureDate(20),
          ticketPricePaise: 300000n,
          totalSeats: 150,
          availableSeats: 150,
          status: EventStatus.PUBLISHED,
          createdById: admin.id,
        },
        {
          code: 'SRCH-TECH-MUM',
          name: 'Mumbai AI Summit 2027',
          description: 'Annual software engineering conference.',
          venue: 'Jio World Convention Centre Mumbai',
          category: 'Tech',
          eventDateTime: futureDate(35),
          ticketPricePaise: 500000n,
          totalSeats: 500,
          availableSeats: 500,
          status: EventStatus.PUBLISHED,
          createdById: admin.id,
        },
        // Non-searchable controls
        {
          code: 'SRCH-DRAFT',
          name: 'Indie Rock Draft Hidden',
          description: 'Draft concert.',
          venue: 'NSCI Dome Mumbai',
          category: 'Music',
          eventDateTime: futureDate(10),
          ticketPricePaise: 150000n,
          totalSeats: 100,
          availableSeats: 100,
          status: EventStatus.DRAFT,
          createdById: admin.id,
        },
        {
          code: 'SRCH-ARCHIVED',
          name: 'Indie Rock Archived Hidden',
          description: 'Archived concert.',
          venue: 'NSCI Dome Mumbai',
          category: 'Music',
          eventDateTime: futureDate(10),
          ticketPricePaise: 150000n,
          totalSeats: 100,
          availableSeats: 100,
          status: EventStatus.PUBLISHED,
          deletedAt: new Date(),
          createdById: admin.id,
        },
        {
          code: 'SRCH-PAST',
          name: 'Indie Rock Past Hidden',
          description: 'Past concert.',
          venue: 'NSCI Dome Mumbai',
          category: 'Music',
          eventDateTime: futureDate(-2),
          ticketPricePaise: 150000n,
          totalSeats: 100,
          availableSeats: 100,
          status: EventStatus.PUBLISHED,
          createdById: admin.id,
        },
      ],
    });
  }

  it('supports case-insensitive partial matching by name, venue, and general q query', async () => {
    await seedCatalog();

    const byName = await request(app).get(`${SEARCH_ENDPOINT}?name=rock`);
    expect(byName.status).toBe(200);
    expect(byName.body.data.events.map((e: { code: string }) => e.code)).toEqual(['SRCH-ROCK-MUM']);

    const byVenue = await request(app).get(`${SEARCH_ENDPOINT}?venue=phoenix`);
    expect(byVenue.status).toBe(200);
    expect(byVenue.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SRCH-JAZZ-BLR',
    ]);

    const byQ = await request(app).get(`${SEARCH_ENDPOINT}?q=mumbai`);
    expect(byQ.status).toBe(200);
    expect(byQ.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SRCH-ROCK-MUM',
      'SRCH-TECH-MUM',
    ]);
  });

  it('filters by category, date range, min/max ticket price in paise, and combines filters with AND', async () => {
    await seedCatalog();

    const categoryRes = await request(app).get(`${SEARCH_ENDPOINT}?category=music`);
    expect(categoryRes.status).toBe(200);
    expect(categoryRes.body.data.events).toHaveLength(2);

    const priceRes = await request(app).get(`${SEARCH_ENDPOINT}?minPrice=200000&maxPrice=400000`);
    expect(priceRes.status).toBe(200);
    expect(priceRes.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SRCH-JAZZ-BLR',
    ]);
    expect(typeof priceRes.body.data.events[0].ticketPrice).toBe('string');

    const dateFrom = futureDate(15).toISOString();
    const dateTo = futureDate(30).toISOString();
    const dateRangeRes = await request(app).get(
      `${SEARCH_ENDPOINT}?dateFrom=${encodeURIComponent(dateFrom)}&dateTo=${encodeURIComponent(dateTo)}`,
    );
    expect(dateRangeRes.status).toBe(200);
    expect(dateRangeRes.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SRCH-JAZZ-BLR',
    ]);

    // Combined AND filters: Music + Mumbai venue + maxPrice 200000
    const combinedRes = await request(app).get(
      `${SEARCH_ENDPOINT}?category=Music&venue=mumbai&maxPrice=200000`,
    );
    expect(combinedRes.status).toBe(200);
    expect(combinedRes.body.data.events.map((e: { code: string }) => e.code)).toEqual([
      'SRCH-ROCK-MUM',
    ]);

    // Conflicting AND filters -> empty results
    const emptyCombinedRes = await request(app).get(
      `${SEARCH_ENDPOINT}?category=Tech&venue=Bangalore`,
    );
    expect(emptyCombinedRes.status).toBe(200);
    expect(emptyCombinedRes.body.data.events).toEqual([]);
    expect(emptyCombinedRes.body.data.pagination.totalItems).toBe(0);
  });

  it('supports pagination on search results', async () => {
    await seedCatalog();

    const page1 = await request(app).get(`${SEARCH_ENDPOINT}?category=Music&page=1&limit=1`);
    expect(page1.status).toBe(200);
    expect(page1.body.data.events).toHaveLength(1);
    expect(page1.body.data.pagination).toEqual({
      page: 1,
      limit: 1,
      totalItems: 2,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const page2 = await request(app).get(`${SEARCH_ENDPOINT}?category=Music&page=2&limit=1`);
    expect(page2.status).toBe(200);
    expect(page2.body.data.events).toHaveLength(1);
    expect(page2.body.data.events[0].code).toBe('SRCH-JAZZ-BLR');
  });

  it.each([
    ['minPrice=-1'],
    ['maxPrice=abc'],
    ['minPrice=300000&maxPrice=100000'],
    ['dateFrom=not-a-date'],
    ['dateTo=not-a-date'],
    [`dateFrom=${futureDate(30).toISOString()}&dateTo=${futureDate(10).toISOString()}`],
    ['page=0'],
    ['limit=101'],
  ])('returns 400 validation error for invalid search query (%s)', async (queryString) => {
    const response = await request(app).get(`${SEARCH_ENDPOINT}?${queryString}`);

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });
});
