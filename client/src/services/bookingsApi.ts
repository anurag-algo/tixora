import type { BookingDetails, ListMyBookingsParams, PaginatedBookingsData } from '../types/booking';
import type { ApiSuccessEnvelope } from '../types/event';
import { apiClient } from './apiClient';

export async function createBookingApi(
  eventId: string,
  ticketCount: number,
  idempotencyKey?: string,
): Promise<BookingDetails> {
  const response = await apiClient.post<ApiSuccessEnvelope<{ booking: BookingDetails }>>(
    `/v1/events/${eventId}/book`,
    { ticketCount },
    idempotencyKey
      ? {
          headers: {
            'Idempotency-Key': idempotencyKey,
          },
        }
      : undefined,
  );
  return response.data.data.booking;
}

export async function listMyBookingsApi(
  params: ListMyBookingsParams = {},
): Promise<PaginatedBookingsData> {
  const cleanParams: Record<string, string | number> = {};
  if (params.page !== undefined) cleanParams.page = params.page;
  if (params.limit !== undefined) cleanParams.limit = params.limit;
  if (params.status !== undefined) cleanParams.status = params.status;

  const response = await apiClient.get<ApiSuccessEnvelope<PaginatedBookingsData>>(
    '/v1/bookings/me',
    {
      params: cleanParams,
    },
  );
  return response.data.data;
}

export async function getBookingByIdApi(bookingId: string): Promise<BookingDetails> {
  const response = await apiClient.get<ApiSuccessEnvelope<{ booking: BookingDetails }>>(
    `/v1/bookings/${bookingId}`,
  );
  return response.data.data.booking;
}

export async function cancelBookingApi(bookingId: string): Promise<BookingDetails> {
  const response = await apiClient.post<ApiSuccessEnvelope<{ booking: BookingDetails }>>(
    `/v1/bookings/${bookingId}/cancel`,
  );
  return response.data.data.booking;
}
