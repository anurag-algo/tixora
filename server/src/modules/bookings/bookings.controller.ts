import type { Request, Response } from 'express';
import { getValidatedQuery } from '../../middleware/validateRequest.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { requireAuthenticatedUser } from '../../utils/authorization.js';
import { parseIdempotencyKeyHeader } from './bookings.domain.js';
import type { CreateBookingInput, ListMyBookingsQueryInput } from './bookings.schema.js';
import {
  cancelBooking,
  createBooking,
  getBookingById,
  listMyBookings,
} from './bookings.service.js';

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

export async function listMyBookingsController(req: Request, res: Response): Promise<void> {
  const actor = requireAuthenticatedUser(req);
  const query = getValidatedQuery<ListMyBookingsQueryInput>(res);
  const result = await listMyBookings(actor.id, query);

  sendSuccess(res, 200, 'Booking history retrieved successfully', result);
}

export async function getBookingDetailsController(
  req: Request<{ id: string }>,
  res: Response,
): Promise<void> {
  const actor = requireAuthenticatedUser(req);
  const booking = await getBookingById(req.params.id, actor);

  sendSuccess(res, 200, 'Booking details retrieved successfully', { booking });
}

export async function cancelBookingController(
  req: Request<{ id: string }>,
  res: Response,
): Promise<void> {
  const actor = requireAuthenticatedUser(req);
  const booking = await cancelBooking(req.params.id, actor);

  sendSuccess(res, 200, 'Booking cancelled successfully', { booking });
}
