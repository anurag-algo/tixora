import { Router } from 'express';
import { authRouter } from '../modules/auth/auth.routes.js';
import { healthRouter } from '../modules/health/health.routes.js';

export const apiRouter = Router();

const v1Router = Router();

v1Router.use('/health', healthRouter);
v1Router.use('/auth', authRouter);

apiRouter.use('/v1', v1Router);
