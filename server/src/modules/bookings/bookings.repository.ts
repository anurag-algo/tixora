import { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { withPrismaErrorMapping } from '../../utils/prismaErrors.js';

export const BOOKING_EVENT_SUMMARY_SELECT = {
  id: true,
  code: true,
  name: true,
  venue: true,
  category: true,
  eventDateTime: true,
  status: true,
} as const;

export const BOOKING_WITH_EVENT_INCLUDE = {
  event: {
    select: BOOKING_EVENT_SUMMARY_SELECT,
  },
} as const;

export type BookingWithEventRecord = Prisma.BookingGetPayload<{
  include: typeof BOOKING_WITH_EVENT_INCLUDE;
}>;

export type IdempotencyRecordWithBooking = Prisma.IdempotencyRecordGetPayload<{
  include: {
    booking: {
      include: typeof BOOKING_WITH_EVENT_INCLUDE;
    };
  };
}>;

export interface CreateBookingRecordInput {
  bookingReference: string;
  eventId: string;
  userId: string;
  ticketCount: number;
  unitPricePaise: bigint;
  totalPricePaise: bigint;
  status: BookingStatus;
}

export interface CreateIdempotencyRecordInput {
  userId: string;
  key: string;
  requestHash: string;
  bookingId: string;
}

export interface FindUserBookingsInput {
  userId: string;
  page: number;
  limit: number;
  status?: BookingStatus;
}

export interface FindUserBookingsResult {
  bookings: BookingWithEventRecord[];
  totalItems: number;
}

export interface LockedBookingRow {
  id: string;
  eventId: string;
  userId: string;
  ticketCount: number;
  status: BookingStatus;
}

export interface DeadlockRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
}

const DEFAULT_MAX_DEADLOCK_RETRIES = 3;
const DEFAULT_RETRY_DELAY_MS = 15;
const RETRYABLE_SQL_STATES = new Set(['40P01', '40001']);

function extractErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }

  const record = error as { code?: unknown; cause?: unknown };
  if (typeof record.code === 'string') {
    return record.code;
  }

  if (record.cause && typeof record.cause === 'object') {
    const causeCode = (record.cause as { code?: unknown }).code;
    if (typeof causeCode === 'string') {
      return causeCode;
    }
  }

  return undefined;
}

function isRetryableTransactionError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
    return true;
  }

  const code = extractErrorCode(error);
  return code !== undefined && RETRYABLE_SQL_STATES.has(code);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Execute a database transaction operation with bounded retries on PostgreSQL deadlocks (`40P01`)
 * or serialization conflicts (`40001` / `P2034`).
 */
export async function withDeadlockRetry<T>(
  operation: () => Promise<T>,
  options: DeadlockRetryOptions = {},
): Promise<T> {
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_DEADLOCK_RETRIES;
  const baseDelayMs = options.baseDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isRetryableTransactionError(error) || attempt >= maxRetries) {
        throw error;
      }

      await sleep(baseDelayMs * (attempt + 1));
    }
  }
}

export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export async function runBookingTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return withDeadlockRetry(() => prisma.$transaction(operation));
}

export async function runWithMappedPrismaErrors<T>(operation: () => Promise<T>): Promise<T> {
  return withPrismaErrorMapping(operation);
}

export async function findIdempotencyRecord(
  client: Prisma.TransactionClient | typeof prisma,
  userId: string,
  key: string,
): Promise<IdempotencyRecordWithBooking | null> {
  return client.idempotencyRecord.findUnique({
    where: {
      userId_key: { userId, key },
    },
    include: {
      booking: {
        include: BOOKING_WITH_EVENT_INCLUDE,
      },
    },
  });
}

export async function createIdempotencyRecord(
  tx: Prisma.TransactionClient,
  data: CreateIdempotencyRecordInput,
): Promise<void> {
  await tx.idempotencyRecord.create({
    data,
  });
}

export async function createBookingRecord(
  tx: Prisma.TransactionClient,
  data: CreateBookingRecordInput,
): Promise<BookingWithEventRecord> {
  return tx.booking.create({
    data,
    include: BOOKING_WITH_EVENT_INCLUDE,
  });
}

export async function findUserBookings({
  userId,
  page,
  limit,
  status,
}: FindUserBookingsInput): Promise<FindUserBookingsResult> {
  return withPrismaErrorMapping(async () => {
    const where: Prisma.BookingWhereInput = {
      userId,
      ...(status !== undefined ? { status } : {}),
    };

    const [bookings, totalItems] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: BOOKING_WITH_EVENT_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.booking.count({ where }),
    ]);

    return { bookings, totalItems };
  });
}

export async function findBookingById(bookingId: string): Promise<BookingWithEventRecord | null> {
  return withPrismaErrorMapping(() =>
    prisma.booking.findUnique({
      where: { id: bookingId },
      include: BOOKING_WITH_EVENT_INCLUDE,
    }),
  );
}

export async function findBookingCancelTarget(
  bookingId: string,
): Promise<{ id: string; eventId: string; userId: string } | null> {
  return withPrismaErrorMapping(() =>
    prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        eventId: true,
        userId: true,
      },
    }),
  );
}

export async function lockBookingForUpdate(
  tx: Prisma.TransactionClient,
  bookingId: string,
): Promise<LockedBookingRow | null> {
  const rows = await tx.$queryRaw<LockedBookingRow[]>`
    SELECT
      id,
      event_id AS "eventId",
      user_id AS "userId",
      ticket_count AS "ticketCount",
      status
    FROM bookings
    WHERE id = ${bookingId}
    FOR UPDATE
  `;

  return rows[0] ?? null;
}

export async function markBookingCancelledRecord(
  tx: Prisma.TransactionClient,
  bookingId: string,
): Promise<BookingWithEventRecord> {
  return tx.booking.update({
    where: { id: bookingId },
    data: {
      status: BookingStatus.CANCELLED,
      cancelledAt: new Date(),
    },
    include: BOOKING_WITH_EVENT_INCLUDE,
  });
}
