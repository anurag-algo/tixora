import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from './apiClient';
import {
  fetchPublishedEventById,
  fetchPublishedEvents,
  getApiErrorMessage,
  isNotFoundOrInvalidIdError,
  searchPublishedEvents,
} from './eventsApi';

describe('eventsApi service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches published upcoming events from GET /v1/events with normalized query params', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Events retrieved successfully',
        data: {
          events: [
            {
              id: '11111111-1111-1111-1111-111111111111',
              code: 'EVT-2026-INDIE',
              name: 'Prateek Kuhad Silhouettes Tour',
              description: 'Live concert in Mumbai',
              venue: 'NSCI Dome, Mumbai',
              category: 'Concerts',
              eventDateTime: '2026-12-20T14:30:00.000Z',
              ticketPrice: '249900',
              totalSeats: 500,
              availableSeats: 120,
              status: 'PUBLISHED',
            },
          ],
          pagination: {
            page: 1,
            limit: 6,
            totalItems: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        },
      },
    });

    const result = await fetchPublishedEvents({
      page: 1,
      limit: 6,
      sortBy: 'eventDateTime',
      sortOrder: 'asc',
    });

    expect(getSpy).toHaveBeenCalledWith('/v1/events', {
      params: {
        page: 1,
        limit: 6,
        sortBy: 'eventDateTime',
        sortOrder: 'asc',
      },
    });
    expect(result.events).toHaveLength(1);
    expect(result.events[0]?.ticketPrice).toBe('249900');
    expect(result.pagination.totalItems).toBe(1);
  });

  it('calls GET /v1/events/search while omitting empty filter parameters', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Events retrieved successfully',
        data: {
          events: [],
          pagination: {
            page: 1,
            limit: 9,
            totalItems: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        },
      },
    });

    await searchPublishedEvents({
      q: '  Sunburn  ',
      venue: '',
      category: 'Festivals',
      page: 1,
      limit: 9,
    });

    expect(getSpy).toHaveBeenCalledWith('/v1/events/search', {
      params: {
        q: 'Sunburn',
        category: 'Festivals',
        page: 1,
        limit: 9,
      },
    });
  });

  it('fetches single published event details by ID from GET /v1/events/:id', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Event details retrieved successfully',
        data: {
          event: {
            id: '22222222-2222-2222-2222-222222222222',
            code: 'EVT-2026-TECH',
            name: 'India Cloud & AI Summit',
            description: 'Annual engineering summit',
            venue: 'BIEC, Bengaluru',
            category: 'Conferences',
            eventDateTime: '2026-12-28T04:00:00.000Z',
            ticketPrice: '499900',
            totalSeats: 300,
            availableSeats: 45,
            status: 'PUBLISHED',
          },
        },
      },
    });

    const event = await fetchPublishedEventById('22222222-2222-2222-2222-222222222222');

    expect(getSpy).toHaveBeenCalledWith('/v1/events/22222222-2222-2222-2222-222222222222');
    expect(event.name).toBe('India Cloud & AI Summit');
  });

  it('extracts safe user-facing error messages from API error payloads', () => {
    const axiosLikeError = {
      isAxiosError: true,
      message: 'Request failed with status code 503',
      response: {
        data: {
          success: false,
          message: 'Public events catalog is temporarily unavailable',
        },
      },
    };

    expect(getApiErrorMessage(axiosLikeError)).toBe(
      'Public events catalog is temporarily unavailable',
    );
    expect(getApiErrorMessage(new Error('Network Error'))).toBe('Network Error');
    expect(getApiErrorMessage(null)).toBe('Unable to load events right now. Please try again.');
  });

  it('detects 404 and 400 invalid event ID errors cleanly', () => {
    expect(isNotFoundOrInvalidIdError({ response: { status: 404 } })).toBe(true);
    expect(isNotFoundOrInvalidIdError({ response: { status: 400 } })).toBe(true);
    expect(isNotFoundOrInvalidIdError({ response: { status: 500 } })).toBe(false);
    expect(isNotFoundOrInvalidIdError(new Error('Network Error'))).toBe(false);
  });
});
