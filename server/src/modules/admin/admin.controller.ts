import type { Request, Response } from 'express';
import { getValidatedQuery } from '../../middleware/validateRequest.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import type {
  AdminBookingsQueryInput,
  AdminEventBookingsQueryInput,
  AdminEventsQueryInput,
} from './admin.schema.js';
import {
  getAdminDashboard,
  getAdminEventBookingReport,
  listAdminBookings,
  listAdminEvents,
} from './admin.service.js';

export async function getAdminDashboardController(_req: Request, res: Response): Promise<void> {
  const metrics = await getAdminDashboard();

  sendSuccess(res, 200, 'Admin dashboard metrics retrieved successfully', metrics);
}

export async function listAdminEventsController(_req: Request, res: Response): Promise<void> {
  const query = getValidatedQuery<AdminEventsQueryInput>(res);
  const result = await listAdminEvents(query);

  sendSuccess(res, 200, 'Admin events retrieved successfully', result);
}

export async function listAdminBookingsController(_req: Request, res: Response): Promise<void> {
  const query = getValidatedQuery<AdminBookingsQueryInput>(res);
  const result = await listAdminBookings(query);

  sendSuccess(res, 200, 'Admin bookings retrieved successfully', result);
}

export async function getAdminEventBookingsController(
  req: Request<{ id: string }>,
  res: Response,
): Promise<void> {
  const query = getValidatedQuery<AdminEventBookingsQueryInput>(res);
  const report = await getAdminEventBookingReport(req.params.id, query);

  sendSuccess(res, 200, 'Event booking report retrieved successfully', report);
}
