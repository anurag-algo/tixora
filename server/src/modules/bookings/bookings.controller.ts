import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { requireAuthenticatedUser } from '../../utils/authorization.js';
import { parseIdempotencyKeyHeader } from './bookings.domain.js';
import type { CreateBookingInput } from './bookings.schema.js';
import { createBooking } from './bookings.service.js';

export async function createBookingController(
  req: Request<{ id: string }, unknown, CreateBookingInput>,
  res: Response,
): Promise<void> {
  const actor = requireAuthenticatedUser(req);
  const idempotencyKey = parseIdempotencyKeyHeader(req.headers['idempotency-key']);
  const { booking, replayed } = await createBooking(
    actor.id,
    req.params.id,
    req.body.ticketCount,
    idempotencyKey,
  );

  sendSuccess(
    res,
    replayed ? 200 : 201,
    replayed ? 'Existing booking retrieved successfully' : 'Booking confirmed successfully',
    { booking },
  );
}
