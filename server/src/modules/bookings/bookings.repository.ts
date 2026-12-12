import { type BookingStatus, type Prisma } from '@prisma/client';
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

export type BookingWithEventRecord = Prisma.BookingGetPayload<{
  include: {
    event: {
      select: typeof BOOKING_EVENT_SUMMARY_SELECT;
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

export async function runBookingTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return withPrismaErrorMapping(() => prisma.$transaction(operation));
}

export async function createBookingRecord(
  tx: Prisma.TransactionClient,
  data: CreateBookingRecordInput,
): Promise<BookingWithEventRecord> {
  return tx.booking.create({
    data,
    include: {
      event: {
        select: BOOKING_EVENT_SUMMARY_SELECT,
      },
    },
  });
}
