import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateQuery } from '../../middleware/validateRequest.js';
import { listMyBookingsController } from './bookings.controller.js';
import { listMyBookingsQuerySchema } from './bookings.schema.js';

export const bookingsRouter = Router();

bookingsRouter.get(
  '/me',
  authenticate,
  validateQuery(listMyBookingsQuerySchema),
  listMyBookingsController,
);
