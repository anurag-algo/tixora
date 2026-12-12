import { Role } from '@prisma/client';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams } from '../../middleware/validateRequest.js';
import {
  archiveEventController,
  createEventController,
  updateEventController,
  updateEventStatusController,
} from './events.controller.js';
import {
  createEventSchema,
  eventIdParamsSchema,
  updateEventSchema,
  updateEventStatusSchema,
} from './events.schema.js';

export const eventsRouter = Router();

eventsRouter.use(authenticate, authorizeRoles(Role.ADMIN));

eventsRouter.post('/', validateBody(createEventSchema), createEventController);
eventsRouter.put(
  '/:id',
  validateParams(eventIdParamsSchema),
  validateBody(updateEventSchema),
  updateEventController,
);
eventsRouter.patch(
  '/:id/status',
  validateParams(eventIdParamsSchema),
  validateBody(updateEventStatusSchema),
  updateEventStatusController,
);
eventsRouter.delete('/:id', validateParams(eventIdParamsSchema), archiveEventController);
