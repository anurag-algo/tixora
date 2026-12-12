import { Role } from '@prisma/client';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validateRequest.js';
import {
  archiveEventController,
  createEventController,
  getEventDetailsController,
  listEventsController,
  searchEventsController,
  updateEventController,
  updateEventStatusController,
} from './events.controller.js';
import {
  createEventSchema,
  eventIdParamsSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
  updateEventStatusSchema,
} from './events.schema.js';

export const eventsRouter = Router();

const requireAdmin = [authenticate, authorizeRoles(Role.ADMIN)];

// Public discovery routes (/search must stay before /:id)
eventsRouter.get('/', validateQuery(listEventsQuerySchema), listEventsController);
eventsRouter.get('/search', validateQuery(searchEventsQuerySchema), searchEventsController);
eventsRouter.get('/:id', validateParams(eventIdParamsSchema), getEventDetailsController);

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
