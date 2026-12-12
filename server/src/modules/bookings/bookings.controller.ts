import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { requireAuthenticatedUser } from '../../utils/authorization.js';
import type { CreateBookingInput } from './bookings.schema.js';
import { createBooking } from './bookings.service.js';

export async function createBookingController(
  req: Request<{ id: string }, unknown, CreateBookingInput>,
  res: Response,
): Promise<void> {
  const actor = requireAuthenticatedUser(req);
  const booking = await createBooking(actor.id, req.params.id, req.body.ticketCount);

  sendSuccess(res, 201, 'Booking confirmed successfully', { booking });
}
