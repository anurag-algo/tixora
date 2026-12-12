import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { createUnauthorizedError } from '../../utils/authorization.js';
import type { CreateEventInput } from './events.schema.js';
import { createEvent } from './events.service.js';

export async function createEventController(
  req: Request<Record<string, never>, unknown, CreateEventInput>,
  res: Response,
): Promise<void> {
  if (!req.user) {
    throw createUnauthorizedError();
  }

  const event = await createEvent(req.body, req.user.id);

  sendSuccess(res, 201, 'Event created successfully', { event });
}
