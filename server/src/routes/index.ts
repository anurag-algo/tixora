import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes.js';
import { eventsRouter } from '../modules/events/events.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';

export const apiRouter = Router();

const v1Router = Router();

v1Router.use('/health', healthRouter);
v1Router.use('/auth', authRouter);
v1Router.use('/events', eventsRouter);

apiRouter.use('/v1', v1Router);
