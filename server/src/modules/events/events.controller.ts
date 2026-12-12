import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { requireAuthenticatedUser } from '../../utils/authorization.js';
import type { CreateEventInput, UpdateEventInput } from './events.schema.js';
import { createEvent, updateEvent } from './events.service.js';

export async function createEventController(
  req: Request<Record<string, never>, unknown, CreateEventInput>,
  res: Response,
): Promise<void> {
  const actor = requireAuthenticatedUser(req);
  const event = await createEvent(req.body, actor.id);

  sendSuccess(res, 201, 'Event created successfully', { event });
}

export async function updateEventController(
  req: Request<{ id: string }, unknown, UpdateEventInput>,
  res: Response,
): Promise<void> {
  const event = await updateEvent(req.params.id, req.body);

  sendSuccess(res, 200, 'Event updated successfully', { event });
}
