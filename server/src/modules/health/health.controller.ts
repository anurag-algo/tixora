import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';

export interface HealthStatusData {
  status: 'healthy';
  timestamp: string;
}

/**
 * Handle GET /api/v1/health requests without accessing external dependencies.
 */
export function getHealth(_req: Request, res: Response): void {
  sendSuccess<HealthStatusData>(res, 200, 'Tixora API is healthy', {
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
}
