import { Router } from 'express';
import { adminRouter } from '../modules/admin/admin.routes.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { bookingsRouter } from '../modules/bookings/bookings.routes.js';
import { eventsRouter } from '../modules/events/events.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';

export const apiRouter = Router();

const v1Router = Router();

v1Router.use('/health', healthRouter);
v1Router.use('/auth', authRouter);
v1Router.use('/events', eventsRouter);
v1Router.use('/bookings', bookingsRouter);
v1Router.use('/admin', adminRouter);

apiRouter.use('/v1', v1Router);
