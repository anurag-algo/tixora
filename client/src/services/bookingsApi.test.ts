import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookingDetails } from '../types/booking';
import { apiClient } from './apiClient';
import {
  cancelBookingApi,
  createBookingApi,
  getBookingByIdApi,
  listMyBookingsApi,
} from './bookingsApi';

const SAMPLE_BOOKING: BookingDetails = {
  id: 'aaaa1111-1111-1111-1111-111111111111',
  bookingReference: 'BKG-2026-DEADBEEF',
  eventId: '11111111-1111-1111-1111-111111111111',
  userId: '22222222-2222-2222-2222-222222222222',
  ticketCount: 2,
  unitPrice: '249900',
  totalPrice: '499800',
  status: 'CONFIRMED',
  cancelledAt: null,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
  event: {
    id: '11111111-1111-1111-1111-111111111111',
    code: 'EVT-2026-MUM',
    name: 'Prateek Kuhad Live in Mumbai',
    venue: 'NSCI Dome · Mumbai',
    category: 'Concerts',
    eventDateTime: '2028-12-19T14:30:00.000Z',
    status: 'PUBLISHED',
  },
};

describe('bookingsApi service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts ticket booking with Idempotency-Key header to POST /v1/events/:id/book', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Booking confirmed successfully',
        data: { booking: SAMPLE_BOOKING },
      },
    });

    const booking = await createBookingApi(
      '11111111-1111-1111-1111-111111111111',
      2,
      'idem-key-123',
    );

    expect(postSpy).toHaveBeenCalledWith(
      '/v1/events/11111111-1111-1111-1111-111111111111/book',
      { ticketCount: 2 },
      { headers: { 'Idempotency-Key': 'idem-key-123' } },
    );
    expect(booking.bookingReference).toBe('BKG-2026-DEADBEEF');
  });

  it('fetches authenticated user booking history, details, and cancels bookings', async () => {
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Booking history retrieved successfully',
          data: {
            bookings: [SAMPLE_BOOKING],
            pagination: {
              page: 1,
              limit: 10,
              totalItems: 1,
              totalPages: 1,
              hasNextPage: false,
              hasPreviousPage: false,
            },
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'Booking details retrieved successfully',
          data: { booking: SAMPLE_BOOKING },
        },
      });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Booking cancelled successfully',
        data: {
          booking: {
            ...SAMPLE_BOOKING,
            status: 'CANCELLED',
            cancelledAt: '2026-12-11T10:00:00.000Z',
          },
        },
      },
    });

    const listRes = await listMyBookingsApi({ page: 1, limit: 10, status: 'CONFIRMED' });
    expect(getSpy).toHaveBeenNthCalledWith(1, '/v1/bookings/me', {
      params: { page: 1, limit: 10, status: 'CONFIRMED' },
    });
    expect(listRes.bookings).toHaveLength(1);

    const detailsRes = await getBookingByIdApi(SAMPLE_BOOKING.id);
    expect(getSpy).toHaveBeenNthCalledWith(2, `/v1/bookings/${SAMPLE_BOOKING.id}`);
    expect(detailsRes.id).toBe(SAMPLE_BOOKING.id);

    const cancelledRes = await cancelBookingApi(SAMPLE_BOOKING.id);
    expect(postSpy).toHaveBeenCalledWith(`/v1/bookings/${SAMPLE_BOOKING.id}/cancel`);
    expect(cancelledRes.status).toBe('CANCELLED');
  });
});
