import type { AuthUser } from '../types/auth';
import type { BookingStatus } from '../types/booking';
import type { EventStatus } from '../types/event';

export interface DemoUserRecord extends AuthUser {
  password: string;
}

export interface DemoEventRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  eventDateTime: string;
  ticketPricePaise: string;
  totalSeats: number;
  availableSeats: number;
  status: EventStatus;
  createdById: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoBookingRecord {
  id: string;
  bookingReference: string;
  eventId: string;
  userId: string;
  ticketCount: number;
  unitPricePaise: string;
  totalPricePaise: string;
  status: BookingStatus;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoIdempotencyRecord {
  userId: string;
  key: string;
  eventId: string;
  ticketCount: number;
  bookingId: string;
}

export interface DemoState {
  version: 1;
  currentUserId: string | null;
  users: DemoUserRecord[];
  events: DemoEventRecord[];
  bookings: DemoBookingRecord[];
  idempotencyRecords: DemoIdempotencyRecord[];
}

export const DEMO_USER_CREDENTIALS = {
  email: 'ananya.sharma@tixora.demo',
  password: 'TixoraUser@2026',
} as const;

export const DEMO_ADMIN_CREDENTIALS = {
  email: 'admin@tixora.demo',
  password: 'TixoraAdmin@2026',
} as const;

export function createInitialDemoState(): DemoState {
  const userId = '10000000-0000-4000-8000-000000000001';
  const adminId = '10000000-0000-4000-8000-000000000002';

  const events: DemoEventRecord[] = [
    {
      id: '20000000-0000-4000-8000-000000000001',
      code: 'TIX-MUM-ARIJIT28',
      name: 'Arijit Singh Live — Mumbai Stadium Tour',
      description:
        'An unforgettable orchestral concert night in Mumbai featuring timeless Hindi hits, acoustic sets, and stadium-scale stage production.',
      venue: 'D.Y. Patil Stadium, Navi Mumbai',
      category: 'Concerts',
      eventDateTime: '2028-09-18T13:30:00.000Z',
      ticketPricePaise: '299900',
      totalSeats: 450,
      availableSeats: 448,
      status: 'PUBLISHED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-01T10:00:00.000Z',
      updatedAt: '2026-06-01T10:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      code: 'TIX-GOA-SUNBURN28',
      name: 'Sunburn Echoes Goa Sunset Festival',
      description:
        'Two-stage coastal music festival bringing electronic headliners, sunset percussion sets, and culinary pop-ups to Vagator Hilltop.',
      venue: 'Vagator Hilltop, Goa',
      category: 'Festivals',
      eventDateTime: '2028-10-20T11:30:00.000Z',
      ticketPricePaise: '349900',
      totalSeats: 600,
      availableSeats: 600,
      status: 'PUBLISHED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-02T10:00:00.000Z',
      updatedAt: '2026-06-02T10:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000003',
      code: 'TIX-BLR-SAAS28',
      name: 'India SaaS & AI Builders Summit',
      description:
        'Full-day practitioner summit in Bengaluru covering production AI systems, distributed architectures, and founder roundtables.',
      venue: 'Bengaluru International Exhibition Centre, Bengaluru',
      category: 'Conferences',
      eventDateTime: '2028-11-06T04:00:00.000Z',
      ticketPricePaise: '499900',
      totalSeats: 300,
      availableSeats: 300,
      status: 'PUBLISHED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-03T10:00:00.000Z',
      updatedAt: '2026-06-03T10:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000004',
      code: 'TIX-MUM-DERBY28',
      name: 'Mumbai vs Bengaluru Night Derby',
      description:
        'Prime-time floodlit cricket showdown under the lights at Wankhede Stadium with reserved pavilion seating.',
      venue: 'Wankhede Stadium, Mumbai',
      category: 'Sports',
      eventDateTime: '2028-12-03T13:30:00.000Z',
      ticketPricePaise: '149900',
      totalSeats: 800,
      availableSeats: 800,
      status: 'PUBLISHED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-04T10:00:00.000Z',
      updatedAt: '2026-06-04T10:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000005',
      code: 'TIX-MUM-PRITHVI28',
      name: 'Prithvi Repertory: Midnight Monsoon',
      description:
        'An intimate two-act contemporary drama exploring memory, letters, and Old Bombay theatre heritage.',
      venue: 'Prithvi Theatre, Juhu, Mumbai',
      category: 'Theatre',
      eventDateTime: '2028-09-26T14:00:00.000Z',
      ticketPricePaise: '79900',
      totalSeats: 160,
      availableSeats: 160,
      status: 'PUBLISHED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-05T10:00:00.000Z',
      updatedAt: '2026-06-05T10:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000006',
      code: 'TIX-HYD-TSWORK28',
      name: 'Zero-to-Production TypeScript Workshop',
      description:
        'Hands-on weekend engineering workshop on strict TypeScript, PostgreSQL concurrency, and accessible React applications.',
      venue: 'T-Hub 2.0, Hyderabad',
      category: 'Workshops',
      eventDateTime: '2028-10-12T05:30:00.000Z',
      ticketPricePaise: '0',
      totalSeats: 80,
      availableSeats: 80,
      status: 'PUBLISHED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-06T10:00:00.000Z',
      updatedAt: '2026-06-06T10:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000007',
      code: 'TIX-JAI-FOLK28',
      name: 'Jaipur Heritage Folk & Fusion Evening',
      description:
        'Courtyard acoustic showcase pairing Rajasthani manganiyar maestros with contemporary indie strings.',
      venue: 'Jawahar Kala Kendra, Jaipur',
      category: 'Concerts',
      eventDateTime: '2028-12-19T14:00:00.000Z',
      ticketPricePaise: '125000',
      totalSeats: 220,
      availableSeats: 220,
      status: 'PUBLISHED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-07T10:00:00.000Z',
      updatedAt: '2026-06-07T10:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000011',
      code: 'TIX-DEL-SIRIFORT28',
      name: 'Capital Stage: Midnight Raga Collective',
      description:
        'An evocative evening of contemporary stage drama and classical live accompaniment at Siri Fort.',
      venue: 'Siri Fort Auditorium, New Delhi',
      category: 'Theatre',
      eventDateTime: '2028-11-16T13:30:00.000Z',
      ticketPricePaise: '119900',
      totalSeats: 320,
      availableSeats: 320,
      status: 'PUBLISHED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-07T12:00:00.000Z',
      updatedAt: '2026-06-07T12:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000008',
      code: 'TIX-BLR-INDIE25',
      name: 'Bengaluru Winter Indie Gala 2025',
      description:
        'Archived 2025 winter edition featuring independent singer-songwriters under the heritage arches of Jayamahal Palace.',
      venue: 'Jayamahal Palace Grounds, Bengaluru',
      category: 'Concerts',
      eventDateTime: '2025-11-15T13:30:00.000Z',
      ticketPricePaise: '199900',
      totalSeats: 250,
      availableSeats: 247,
      status: 'COMPLETED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2025-09-10T10:00:00.000Z',
      updatedAt: '2025-11-16T08:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000009',
      code: 'TIX-CHE-CARNATIC29',
      name: 'Chennai Classical Carnatic Recital',
      description:
        'Upcoming draft recital celebrating classical vocal and violin ensembles during the Chennai music season.',
      venue: 'Music Academy, Chennai',
      category: 'Concerts',
      eventDateTime: '2029-01-14T13:00:00.000Z',
      ticketPricePaise: '119900',
      totalSeats: 180,
      availableSeats: 180,
      status: 'DRAFT',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-08T10:00:00.000Z',
      updatedAt: '2026-06-08T10:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000010',
      code: 'TIX-PUN-CINEMA28',
      name: 'Pune Open-Air Film & Score Night',
      description:
        'Scheduled outdoor live cinema screening and orchestral score event currently cancelled by organizer.',
      venue: 'Mahalaxmi Lawns, Pune',
      category: 'Festivals',
      eventDateTime: '2028-11-28T13:00:00.000Z',
      ticketPricePaise: '89900',
      totalSeats: 200,
      availableSeats: 200,
      status: 'CANCELLED',
      createdById: adminId,
      deletedAt: null,
      createdAt: '2026-06-09T10:00:00.000Z',
      updatedAt: '2026-06-10T10:00:00.000Z',
    },
  ];

  const bookings: DemoBookingRecord[] = [
    {
      id: '30000000-0000-4000-8000-000000000001',
      bookingReference: 'TIX-2026-MUM01',
      eventId: '20000000-0000-4000-8000-000000000001',
      userId,
      ticketCount: 2,
      unitPricePaise: '299900',
      totalPricePaise: '599800',
      status: 'CONFIRMED',
      cancelledAt: null,
      createdAt: '2026-08-10T11:20:00.000Z',
      updatedAt: '2026-08-10T11:20:00.000Z',
    },
    {
      id: '30000000-0000-4000-8000-000000000002',
      bookingReference: 'TIX-2025-BLR02',
      eventId: '20000000-0000-4000-8000-000000000008',
      userId,
      ticketCount: 3,
      unitPricePaise: '199900',
      totalPricePaise: '599700',
      status: 'CONFIRMED',
      cancelledAt: null,
      createdAt: '2025-10-05T09:15:00.000Z',
      updatedAt: '2025-10-05T09:15:00.000Z',
    },
    {
      id: '30000000-0000-4000-8000-000000000003',
      bookingReference: 'TIX-2026-GOA03',
      eventId: '20000000-0000-4000-8000-000000000002',
      userId,
      ticketCount: 1,
      unitPricePaise: '349900',
      totalPricePaise: '349900',
      status: 'CANCELLED',
      cancelledAt: '2026-08-12T15:40:00.000Z',
      createdAt: '2026-08-11T12:00:00.000Z',
      updatedAt: '2026-08-12T15:40:00.000Z',
    },
  ];

  return {
    version: 1,
    currentUserId: null,
    users: [
      {
        id: userId,
        name: 'Ananya Sharma',
        email: DEMO_USER_CREDENTIALS.email,
        role: 'USER',
        createdAt: '2025-09-01T08:00:00.000Z',
        password: DEMO_USER_CREDENTIALS.password,
      },
      {
        id: adminId,
        name: 'Vikram Mehta',
        email: DEMO_ADMIN_CREDENTIALS.email,
        role: 'ADMIN',
        createdAt: '2025-08-15T08:00:00.000Z',
        password: DEMO_ADMIN_CREDENTIALS.password,
      },
    ],
    events,
    bookings,
    idempotencyRecords: [],
  };
}
