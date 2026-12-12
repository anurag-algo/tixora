import { Role } from '@prisma/client';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRoles } from '../../middleware/authorize.js';
import { validateParams, validateQuery } from '../../middleware/validateRequest.js';
import { eventIdParamsSchema } from '../events/events.schema.js';
import {
  getAdminDashboardController,
  getAdminEventBookingsController,
  listAdminBookingsController,
  listAdminEventsController,
} from './admin.controller.js';
import {
  adminBookingsQuerySchema,
  adminEventBookingsQuerySchema,
  adminEventsQuerySchema,
} from './admin.schema.js';

export const adminRouter = Router();

adminRouter.use(authenticate, authorizeRoles(Role.ADMIN));

adminRouter.get('/dashboard', getAdminDashboardController);
adminRouter.get('/events', validateQuery(adminEventsQuerySchema), listAdminEventsController);
adminRouter.get(
  '/events/:id/bookings',
  validateParams(eventIdParamsSchema),
  validateQuery(adminEventBookingsQuerySchema),
  getAdminEventBookingsController,
);
adminRouter.get('/bookings', validateQuery(adminBookingsQuerySchema), listAdminBookingsController);
