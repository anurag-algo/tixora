import type {
  ApiSuccessEnvelope,
  ListPublishedEventsParams,
  PaginatedEventsData,
  PublicDiscoveryEvent,
  SearchPublishedEventsParams,
} from '../types/event';
import { apiClient } from './apiClient';

function buildCleanQueryParams(params: object): Record<string, string | number> {
  const cleaned: Record<string, string | number> = {};

  for (const [key, rawValue] of Object.entries(params)) {
    if (rawValue === undefined || rawValue === null) {
      continue;
    }

    if (typeof rawValue === 'string') {
      const trimmed = rawValue.trim();
      if (trimmed.length > 0) {
        cleaned[key] = trimmed;
      }
      continue;
    }

    if (typeof rawValue === 'number') {
      cleaned[key] = rawValue;
    }
  }

  return cleaned;
}

export async function fetchPublishedEvents(
  params: ListPublishedEventsParams = {},
): Promise<PaginatedEventsData> {
  const response = await apiClient.get<ApiSuccessEnvelope<PaginatedEventsData>>('/v1/events', {
    params: buildCleanQueryParams(params),
  });
  return response.data.data;
}

export async function searchPublishedEvents(
  params: SearchPublishedEventsParams = {},
): Promise<PaginatedEventsData> {
  const response = await apiClient.get<ApiSuccessEnvelope<PaginatedEventsData>>(
    '/v1/events/search',
    {
      params: buildCleanQueryParams(params),
    },
  );
  return response.data.data;
}

export async function fetchPublishedEventById(id: string): Promise<PublicDiscoveryEvent> {
  const response = await apiClient.get<ApiSuccessEnvelope<{ event: PublicDiscoveryEvent }>>(
    `/v1/events/${id}`,
  );
  return response.data.data.event;
}

interface AxiosErrorShape {
  response?: {
    status?: unknown;
    data?: {
      message?: unknown;
    };
  };
  message?: unknown;
}

export function isNotFoundOrInvalidIdError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const status = (error as AxiosErrorShape).response?.status;
  return status === 404 || status === 400;
}

export function getApiErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as AxiosErrorShape;
    const apiMessage = candidate.response?.data?.message;
    if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
      return apiMessage;
    }
    if (typeof candidate.message === 'string' && candidate.message.trim().length > 0) {
      return candidate.message;
    }
  }

  return 'Unable to load events right now. Please try again.';
}
