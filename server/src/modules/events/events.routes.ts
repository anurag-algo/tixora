import { Role } from '@prisma/client';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRoles } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validateRequest.js';
import { createEventController } from './events.controller.js';
import { createEventSchema } from './events.schema.js';

export const eventsRouter = Router();

eventsRouter.use(authenticate, authorizeRoles(Role.ADMIN));

eventsRouter.post('/', validateBody(createEventSchema), createEventController);
