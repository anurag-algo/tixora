import { Router, type Request, type Response } from 'express';

export const apiRouter = Router();

apiRouter.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'tixora-server',
    timestamp: new Date().toISOString(),
  });
});
