import type {
  AdminBookingsQueryParams,
  AdminDashboardMetrics,
  AdminEventBookingReportData,
  AdminEventBookingsQueryParams,
  AdminEventsQueryParams,
  AdminMutatedEventDto,
  CreateAdminEventPayload,
  PaginatedAdminBookingsData,
  PaginatedAdminEventsData,
  UpdateAdminEventPayload,
} from '../types/admin';
import type { ApiSuccessEnvelope, EventStatus } from '../types/event';
import { apiClient } from './apiClient';

function cleanQuery(
  raw: Record<string, string | number | undefined>,
): Record<string, string | number> {
  const result: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined) continue;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length > 0) result[key] = trimmed;
      continue;
    }
    result[key] = value;
  }
  return result;
}

export async function getAdminDashboardApi(): Promise<AdminDashboardMetrics> {
  const response =
    await apiClient.get<ApiSuccessEnvelope<AdminDashboardMetrics>>('/v1/admin/dashboard');
  return response.data.data;
}

export async function listAdminEventsApi(
  params: AdminEventsQueryParams = {},
): Promise<PaginatedAdminEventsData> {
  const response = await apiClient.get<ApiSuccessEnvelope<PaginatedAdminEventsData>>(
    '/v1/admin/events',
    {
      params: cleanQuery({
        page: params.page,
        limit: params.limit,
        status: params.status,
        category: params.category,
        archived: params.archived === undefined ? undefined : String(params.archived),
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
      }),
    },
  );
  return response.data.data;
}

export async function listAdminBookingsApi(
  params: AdminBookingsQueryParams = {},
): Promise<PaginatedAdminBookingsData> {
  const response = await apiClient.get<ApiSuccessEnvelope<PaginatedAdminBookingsData>>(
    '/v1/admin/bookings',
    {
      params: cleanQuery({
        page: params.page,
        limit: params.limit,
        status: params.status,
        eventId: params.eventId,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      }),
    },
  );
  return response.data.data;
}

export async function getAdminEventBookingReportApi(
  eventId: string,
  params: AdminEventBookingsQueryParams = {},
): Promise<AdminEventBookingReportData> {
  const response = await apiClient.get<ApiSuccessEnvelope<AdminEventBookingReportData>>(
    `/v1/admin/events/${eventId}/bookings`,
    {
      params: cleanQuery({
        page: params.page,
        limit: params.limit,
        status: params.status,
      }),
    },
  );
  return response.data.data;
}

export async function createAdminEventApi(
  payload: CreateAdminEventPayload,
): Promise<AdminMutatedEventDto> {
  const response = await apiClient.post<ApiSuccessEnvelope<{ event: AdminMutatedEventDto }>>(
    '/v1/events',
    payload,
  );
  return response.data.data.event;
}

export async function updateAdminEventApi(
  eventId: string,
  payload: UpdateAdminEventPayload,
): Promise<AdminMutatedEventDto> {
  const response = await apiClient.put<ApiSuccessEnvelope<{ event: AdminMutatedEventDto }>>(
    `/v1/events/${eventId}`,
    payload,
  );
  return response.data.data.event;
}

export async function updateAdminEventStatusApi(
  eventId: string,
  status: EventStatus,
): Promise<AdminMutatedEventDto> {
  const response = await apiClient.patch<ApiSuccessEnvelope<{ event: AdminMutatedEventDto }>>(
    `/v1/events/${eventId}/status`,
    { status },
  );
  return response.data.data.event;
}

export async function archiveAdminEventApi(eventId: string): Promise<AdminMutatedEventDto> {
  const response = await apiClient.delete<ApiSuccessEnvelope<{ event: AdminMutatedEventDto }>>(
    `/v1/events/${eventId}`,
  );
  return response.data.data.event;
}

export async function addAdminEventSeatsApi(
  eventId: string,
  additionalSeats: number,
): Promise<AdminMutatedEventDto> {
  const response = await apiClient.post<ApiSuccessEnvelope<{ event: AdminMutatedEventDto }>>(
    `/v1/events/${eventId}/add-seats`,
    { additionalSeats },
  );
  return response.data.data.event;
}

export async function updateAdminEventCapacityApi(
  eventId: string,
  totalSeats: number,
): Promise<AdminMutatedEventDto> {
  const response = await apiClient.patch<ApiSuccessEnvelope<{ event: AdminMutatedEventDto }>>(
    `/v1/events/${eventId}/capacity`,
    { totalSeats },
  );
  return response.data.data.event;
}
