import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addAdminEventSeatsApi,
  archiveAdminEventApi,
  createAdminEventApi,
  getAdminDashboardApi,
  getAdminEventBookingReportApi,
  listAdminBookingsApi,
  listAdminEventsApi,
  updateAdminEventApi,
  updateAdminEventCapacityApi,
  updateAdminEventStatusApi,
} from './adminApi';
import { apiClient } from './apiClient';

describe('adminApi service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches dashboard aggregates, admin events list, admin bookings list, and event report', async () => {
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'ok',
          data: {
            events: {
              total: 4,
              active: 3,
              archived: 1,
              byStatus: { DRAFT: 1, PUBLISHED: 2, CANCELLED: 0, COMPLETED: 1 },
            },
            bookings: { total: 5, confirmed: 4, cancelled: 1 },
            tickets: { totalSold: 12 },
            bookingValue: { totalPaise: '2400000' },
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'ok',
          data: {
            events: [],
            pagination: {
              page: 1,
              limit: 10,
              totalItems: 0,
              totalPages: 0,
              hasNextPage: false,
              hasPreviousPage: false,
            },
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'ok',
          data: {
            bookings: [],
            pagination: {
              page: 1,
              limit: 10,
              totalItems: 0,
              totalPages: 0,
              hasNextPage: false,
              hasPreviousPage: false,
            },
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          message: 'ok',
          data: {
            event: { id: 'evt-1' },
            summary: { filteredTicketTotal: 4 },
            bookings: [],
            pagination: {
              page: 1,
              limit: 10,
              totalItems: 0,
              totalPages: 0,
              hasNextPage: false,
              hasPreviousPage: false,
            },
          },
        },
      });

    const dashboard = await getAdminDashboardApi();
    expect(getSpy).toHaveBeenNthCalledWith(1, '/v1/admin/dashboard');
    expect(dashboard.tickets.totalSold).toBe(12);

    await listAdminEventsApi({ page: 1, limit: 10, status: 'DRAFT', archived: false });
    expect(getSpy).toHaveBeenNthCalledWith(2, '/v1/admin/events', {
      params: { page: 1, limit: 10, status: 'DRAFT', archived: 'false' },
    });

    await listAdminBookingsApi({ page: 1, limit: 10, status: 'CONFIRMED', eventId: 'evt-1' });
    expect(getSpy).toHaveBeenNthCalledWith(3, '/v1/admin/bookings', {
      params: { page: 1, limit: 10, status: 'CONFIRMED', eventId: 'evt-1' },
    });

    const report = await getAdminEventBookingReportApi('evt-1', {
      page: 1,
      limit: 10,
      status: 'CONFIRMED',
    });
    expect(getSpy).toHaveBeenNthCalledWith(4, '/v1/admin/events/evt-1/bookings', {
      params: { page: 1, limit: 10, status: 'CONFIRMED' },
    });
    expect(report.summary.filteredTicketTotal).toBe(4);
  });

  it('invokes create, update, status, archive, add-seats, and capacity mutations cleanly', async () => {
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ data: { success: true, data: { event: { id: 'evt-1' } } } })
      .mockResolvedValueOnce({ data: { success: true, data: { event: { id: 'evt-1' } } } });
    const putSpy = vi
      .spyOn(apiClient, 'put')
      .mockResolvedValueOnce({ data: { success: true, data: { event: { id: 'evt-1' } } } });
    const patchSpy = vi
      .spyOn(apiClient, 'patch')
      .mockResolvedValueOnce({ data: { success: true, data: { event: { id: 'evt-1' } } } })
      .mockResolvedValueOnce({ data: { success: true, data: { event: { id: 'evt-1' } } } });
    const deleteSpy = vi
      .spyOn(apiClient, 'delete')
      .mockResolvedValueOnce({ data: { success: true, data: { event: { id: 'evt-1' } } } });

    await createAdminEventApi({
      name: 'Mumbai Jazz',
      description: 'Live jazz performance.',
      venue: 'NCPA · Mumbai',
      category: 'Concerts',
      eventDateTime: '2028-12-20T14:00:00.000Z',
      ticketPrice: 149900,
      totalSeats: 200,
    });
    expect(postSpy).toHaveBeenNthCalledWith(
      1,
      '/v1/events',
      expect.objectContaining({ name: 'Mumbai Jazz' }),
    );

    await updateAdminEventApi('evt-1', { name: 'Mumbai Jazz Updated' });
    expect(putSpy).toHaveBeenCalledWith('/v1/events/evt-1', { name: 'Mumbai Jazz Updated' });

    await updateAdminEventStatusApi('evt-1', 'PUBLISHED');
    expect(patchSpy).toHaveBeenNthCalledWith(1, '/v1/events/evt-1/status', { status: 'PUBLISHED' });

    await addAdminEventSeatsApi('evt-1', 50);
    expect(postSpy).toHaveBeenNthCalledWith(2, '/v1/events/evt-1/add-seats', {
      additionalSeats: 50,
    });

    await updateAdminEventCapacityApi('evt-1', 300);
    expect(patchSpy).toHaveBeenNthCalledWith(2, '/v1/events/evt-1/capacity', { totalSeats: 300 });

    await archiveAdminEventApi('evt-1');
    expect(deleteSpy).toHaveBeenCalledWith('/v1/events/evt-1');
  });
});
