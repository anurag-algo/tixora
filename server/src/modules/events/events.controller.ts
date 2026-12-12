import type { Request, Response } from 'express';
import { getValidatedQuery } from '../../middleware/validateRequest.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { requireAuthenticatedUser } from '../../utils/authorization.js';
import type {
  AddEventSeatsInput,
  CreateEventInput,
  ListEventsQueryInput,
  SearchEventsQueryInput,
  UpdateEventCapacityInput,
  UpdateEventInput,
  UpdateEventStatusInput,
} from './events.schema.js';
import {
  addEventSeats,
  archiveEvent,
  createEvent,
  getPublishedEventById,
  listPublishedEvents,
  searchPublishedEvents,
  updateEvent,
  updateEventCapacity,
  updateEventStatus,
} from './events.service.js';

export async function listEventsController(_req: Request, res: Response): Promise<void> {
  const query = getValidatedQuery<ListEventsQueryInput>(res);
  const result = await listPublishedEvents(query);

  sendSuccess(res, 200, 'Events retrieved successfully', result);
}

export async function searchEventsController(_req: Request, res: Response): Promise<void> {
  const query = getValidatedQuery<SearchEventsQueryInput>(res);
  const result = await searchPublishedEvents(query);

  sendSuccess(res, 200, 'Events retrieved successfully', result);
}

export async function getEventDetailsController(
  req: Request<{ id: string }>,
  res: Response,
): Promise<void> {
  const event = await getPublishedEventById(req.params.id);

  sendSuccess(res, 200, 'Event details retrieved successfully', { event });
}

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

export async function updateEventStatusController(
  req: Request<{ id: string }, unknown, UpdateEventStatusInput>,
  res: Response,
): Promise<void> {
  const event = await updateEventStatus(req.params.id, req.body.status);

  sendSuccess(res, 200, 'Event status updated successfully', { event });
}

export async function archiveEventController(
  req: Request<{ id: string }>,
  res: Response,
): Promise<void> {
  const event = await archiveEvent(req.params.id);

  sendSuccess(res, 200, 'Event archived successfully', { event });
}

export async function addEventSeatsController(
  req: Request<{ id: string }, unknown, AddEventSeatsInput>,
  res: Response,
): Promise<void> {
  const event = await addEventSeats(req.params.id, req.body.additionalSeats);

  sendSuccess(res, 200, 'Event seats added successfully', { event });
}

export async function updateEventCapacityController(
  req: Request<{ id: string }, unknown, UpdateEventCapacityInput>,
  res: Response,
): Promise<void> {
  const event = await updateEventCapacity(req.params.id, req.body.totalSeats);

  sendSuccess(res, 200, 'Event capacity updated successfully', { event });
}
