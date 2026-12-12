import { Role } from '@prisma/client';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validateRequest.js';
import { createBookingController } from '../bookings/bookings.controller.js';
import { createBookingSchema } from '../bookings/bookings.schema.js';
import {
  addEventSeatsController,
  archiveEventController,
  createEventController,
  getEventDetailsController,
  listEventsController,
  searchEventsController,
  updateEventCapacityController,
  updateEventController,
  updateEventStatusController,
} from './events.controller.js';
import {
  addEventSeatsSchema,
  createEventSchema,
  eventIdParamsSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventCapacitySchema,
  updateEventSchema,
  updateEventStatusSchema,
} from './events.schema.js';

export const eventsRouter = Router();

const requireAdmin = [authenticate, authorizeRoles(Role.ADMIN)];
const requireCustomer = [authenticate, authorizeRoles(Role.USER)];

// Public discovery routes (/search must stay before /:id)
eventsRouter.get('/', validateQuery(listEventsQuerySchema), listEventsController);
eventsRouter.get('/search', validateQuery(searchEventsQuerySchema), searchEventsController);
eventsRouter.get('/:id', validateParams(eventIdParamsSchema), getEventDetailsController);

// Authenticated customer booking route
eventsRouter.post(
  '/:id/book',
  ...requireCustomer,
  validateParams(eventIdParamsSchema),
  validateBody(createBookingSchema),
  createBookingController,
);

// Admin event management routes
eventsRouter.post('/', ...requireAdmin, validateBody(createEventSchema), createEventController);
eventsRouter.put(
  '/:id',
  ...requireAdmin,
  validateParams(eventIdParamsSchema),
  validateBody(updateEventSchema),
  updateEventController,
);
eventsRouter.patch(
  '/:id/status',
  ...requireAdmin,
  validateParams(eventIdParamsSchema),
  validateBody(updateEventStatusSchema),
  updateEventStatusController,
);
eventsRouter.delete(
  '/:id',
  ...requireAdmin,
  validateParams(eventIdParamsSchema),
  archiveEventController,
);
eventsRouter.post(
  '/:id/add-seats',
  ...requireAdmin,
  validateParams(eventIdParamsSchema),
  validateBody(addEventSeatsSchema),
  addEventSeatsController,
);
eventsRouter.patch(
  '/:id/capacity',
  ...requireAdmin,
  validateParams(eventIdParamsSchema),
  validateBody(updateEventCapacitySchema),
  updateEventCapacityController,
);
