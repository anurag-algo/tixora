import { pathToFileURL } from 'node:url';
import { EventStatus, type PrismaClient } from '@prisma/client';

export interface ProductionDemoEventTemplate {
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDateTime: Date;
  ticketPricePaise: bigint;
  totalSeats: number;
  availableSeats: number;
  status: EventStatus;
}

export const PRODUCTION_DEMO_EVENTS: readonly ProductionDemoEventTemplate[] = [
  {
    code: 'TIX-MUM-ARIJIT28',
    name: 'Arijit Singh Live — Mumbai Stadium Tour',
    description:
      'An unforgettable orchestral concert night in Mumbai featuring timeless Hindi hits, acoustic sets, and stadium-scale stage production.',
    venue: 'D.Y. Patil Stadium, Navi Mumbai',
    category: 'Concerts',
    eventDateTime: new Date('2028-09-18T13:30:00.000Z'),
    ticketPricePaise: 299900n,
    totalSeats: 450,
    availableSeats: 450,
    status: EventStatus.PUBLISHED,
  },
  {
    code: 'TIX-GOA-SUNBURN28',
    name: 'Sunburn Echoes Goa Sunset Festival',
    description:
      'Two-stage coastal music festival bringing electronic headliners, sunset percussion sets, and culinary pop-ups to Vagator Hilltop.',
    venue: 'Vagator Hilltop, Goa',
    category: 'Festivals',
    eventDateTime: new Date('2028-10-20T11:30:00.000Z'),
    ticketPricePaise: 349900n,
    totalSeats: 600,
    availableSeats: 600,
    status: EventStatus.PUBLISHED,
  },
  {
    code: 'TIX-BLR-SAAS28',
    name: 'India SaaS & AI Builders Summit',
    description:
      'Full-day practitioner summit in Bengaluru covering production AI systems, distributed architectures, and founder roundtables.',
    venue: 'Bengaluru International Exhibition Centre, Bengaluru',
    category: 'Conferences',
    eventDateTime: new Date('2028-11-06T04:00:00.000Z'),
    ticketPricePaise: 499900n,
    totalSeats: 300,
    availableSeats: 300,
    status: EventStatus.PUBLISHED,
  },
  {
    code: 'TIX-MUM-DERBY28',
    name: 'Mumbai vs Bengaluru Night Derby',
    description:
      'Prime-time floodlit cricket showdown under the lights at Wankhede Stadium with reserved pavilion seating.',
    venue: 'Wankhede Stadium, Mumbai',
    category: 'Sports',
    eventDateTime: new Date('2028-12-03T13:30:00.000Z'),
    ticketPricePaise: 149900n,
    totalSeats: 800,
    availableSeats: 800,
    status: EventStatus.PUBLISHED,
  },
  {
    code: 'TIX-MUM-PRITHVI28',
    name: 'Prithvi Repertory: Midnight Monsoon',
    description:
      'An intimate two-act contemporary drama exploring memory, letters, and Old Bombay theatre heritage.',
    venue: 'Prithvi Theatre, Juhu, Mumbai',
    category: 'Theatre',
    eventDateTime: new Date('2028-09-26T14:00:00.000Z'),
    ticketPricePaise: 79900n,
    totalSeats: 160,
    availableSeats: 160,
    status: EventStatus.PUBLISHED,
  },
  {
    code: 'TIX-HYD-TSWORK28',
    name: 'Zero-to-Production TypeScript Workshop',
    description:
      'Hands-on weekend engineering workshop on strict TypeScript, PostgreSQL concurrency, and accessible React applications.',
    venue: 'T-Hub 2.0, Hyderabad',
    category: 'Workshops',
    eventDateTime: new Date('2028-10-12T05:30:00.000Z'),
    ticketPricePaise: 0n,
    totalSeats: 80,
    availableSeats: 80,
    status: EventStatus.PUBLISHED,
  },
  {
    code: 'TIX-JAI-FOLK28',
    name: 'Jaipur Heritage Folk & Fusion Evening',
    description:
      'Courtyard acoustic showcase pairing Rajasthani manganiyar maestros with contemporary indie strings.',
    venue: 'Jawahar Kala Kendra, Jaipur',
    category: 'Concerts',
    eventDateTime: new Date('2028-12-19T14:00:00.000Z'),
    ticketPricePaise: 125000n,
    totalSeats: 220,
    availableSeats: 220,
    status: EventStatus.PUBLISHED,
  },
  {
    code: 'TIX-DEL-SIRIFORT28',
    name: 'Capital Stage: Midnight Raga Collective',
    description:
      'An evocative evening of contemporary stage drama and classical live accompaniment at Siri Fort.',
    venue: 'Siri Fort Auditorium, New Delhi',
    category: 'Theatre',
    eventDateTime: new Date('2028-11-16T13:30:00.000Z'),
    ticketPricePaise: 119900n,
    totalSeats: 320,
    availableSeats: 320,
    status: EventStatus.PUBLISHED,
  },
];

export interface SeedResult {
  insertedCount: number;
  skippedCount: number;
}

/**
 * Insert missing curated PUBLISHED Indian events without overwriting or deleting existing rows.
 */
export async function seedProductionDemoEvents(
  prismaClient: PrismaClient,
  organizerUserId: string,
): Promise<SeedResult> {
  const existingRows = await prismaClient.event.findMany({
    where: {
      code: {
        in: PRODUCTION_DEMO_EVENTS.map((event) => event.code),
      },
    },
    select: { code: true },
  });

  const existingCodes = new Set(existingRows.map((row) => row.code));
  const missingEvents = PRODUCTION_DEMO_EVENTS.filter((event) => !existingCodes.has(event.code));

  if (missingEvents.length === 0) {
    return {
      insertedCount: 0,
      skippedCount: PRODUCTION_DEMO_EVENTS.length,
    };
  }

  const created = await prismaClient.event.createMany({
    data: missingEvents.map((event) => ({
      ...event,
      createdById: organizerUserId,
    })),
    skipDuplicates: true,
  });

  return {
    insertedCount: created.count,
    skippedCount: existingCodes.size,
  };
}

async function runCli(): Promise<void> {
  const { prisma, disconnectPrisma } = await import('../src/lib/prisma.js');
  try {
    const explicitOrganizerId = process.env['SEED_ORGANIZER_USER_ID']?.trim();
    const organizer = explicitOrganizerId
      ? await prisma.user.findUnique({
          where: { id: explicitOrganizerId },
          select: { id: true },
        })
      : await prisma.user.findFirst({
          orderBy: [{ role: 'desc' }, { createdAt: 'asc' }],
          select: { id: true },
        });

    if (!organizer) {
      throw new Error(
        'Cannot seed events because no user exists in `users` (`events.created_by_id` requires an existing user). Register a user first or pass SEED_ORGANIZER_USER_ID.',
      );
    }

    const result = await seedProductionDemoEvents(prisma, organizer.id);
    console.info(
      `Seed complete: inserted ${result.insertedCount} event(s), skipped ${result.skippedCount} existing event(s).`,
    );
  } finally {
    await disconnectPrisma();
  }
}

const isDirectExecution =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  runCli().catch((err: unknown) => {
    console.error('Seed failed:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
