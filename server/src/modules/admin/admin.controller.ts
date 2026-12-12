import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getAdminDashboard } from './admin.service.js';

export async function getAdminDashboardController(_req: Request, res: Response): Promise<void> {
  const metrics = await getAdminDashboard();

  sendSuccess(res, 200, 'Admin dashboard metrics retrieved successfully', metrics);
}
