import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateParams, validateQuery } from '../../middleware/validateRequest.js';
import {
  cancelBookingController,
  getBookingDetailsController,
  listMyBookingsController,
} from './bookings.controller.js';
import { bookingIdParamsSchema, listMyBookingsQuerySchema } from './bookings.schema.js';

export const bookingsRouter = Router();

// Register /me before /:id so "me" is never matched as a UUID param
bookingsRouter.get(
  '/me',
  authenticate,
  validateQuery(listMyBookingsQuerySchema),
  listMyBookingsController,
);
bookingsRouter.get(
  '/:id',
  authenticate,
  validateParams(bookingIdParamsSchema),
  getBookingDetailsController,
);
bookingsRouter.post(
  '/:id/cancel',
  authenticate,
  validateParams(bookingIdParamsSchema),
  cancelBookingController,
);
