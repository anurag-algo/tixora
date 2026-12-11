import { Router } from 'express';
import { healthRouter } from '../modules/health/health.routes.js';

export const apiRouter = Router();

const v1Router = Router();

v1Router.use('/health', healthRouter);

apiRouter.use('/v1', v1Router);
