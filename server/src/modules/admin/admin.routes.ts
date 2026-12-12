import { Role } from '@prisma/client';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorizeRoles } from '../../middleware/authorize.js';
import { validateQuery } from '../../middleware/validateRequest.js';
import { getAdminDashboardController, listAdminEventsController } from './admin.controller.js';
import { adminEventsQuerySchema } from './admin.schema.js';

export const adminRouter = Router();

adminRouter.use(authenticate, authorizeRoles(Role.ADMIN));

adminRouter.get('/dashboard', getAdminDashboardController);
adminRouter.get('/events', validateQuery(adminEventsQuerySchema), listAdminEventsController);
