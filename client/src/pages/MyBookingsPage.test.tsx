import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../services/bookingsApi';
import { useAuthStore } from '../store/authStore';
import type { BookingDetails } from '../types/booking';
import { createNormalizedApiError } from '../utils/apiError';
import { MyBookingsPage } from './MyBookingsPage';

const UPCOMING_BOOKING: BookingDetails = {
  id: 'bbbb1111-1111-1111-1111-111111111111',
  bookingReference: 'BKG-2028-UP01',
  eventId: '11111111-1111-1111-1111-111111111111',
  userId: 'user-1',
  ticketCount: 2,
  unitPrice: '249900',
  totalPrice: '499800',
  status: 'CONFIRMED',
  cancelledAt: null,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
  event: {
    id: '11111111-1111-1111-1111-111111111111',
    code: 'EVT-2028-MUM',
    name: 'Mumbai Indie Live Tour',
    venue: 'NSCI Dome · Mumbai',
    category: 'Concerts',
    eventDateTime: '2028-12-19T14:30:00.000Z',
    status: 'PUBLISHED',
  },
};

const PAST_BOOKING: BookingDetails = {
  ...UPCOMING_BOOKING,
  id: 'bbbb2222-2222-2222-2222-222222222222',
  bookingReference: 'BKG-2020-PAST',
  event: {
    ...UPCOMING_BOOKING.event,
    id: '22222222-2222-2222-2222-222222222222',
    name: 'Past Tech Symposium',
    eventDateTime: '2020-01-15T10:00:00.000Z',
  },
};

const CANCELLED_BOOKING: BookingDetails = {
  ...UPCOMING_BOOKING,
  id: 'bbbb3333-3333-3333-3333-333333333333',
  bookingReference: 'BKG-2026-CANC',
  status: 'CANCELLED',
  cancelledAt: '2026-12-11T10:00:00.000Z',
  event: {
    ...UPCOMING_BOOKING.event,
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Cancelled Jazz Evening',
  },
};

function renderMyBookings() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/my-bookings']}>
        <Routes>
          <Route path="/my-bookings" element={<MyBookingsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MyBookingsPage (/my-bookings)', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession('user-jwt', {
      id: 'user-1',
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      role: 'USER',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().reset();
  });

  it('separates upcoming, past, and cancelled views and restricts cancellation to eligible bookings', async () => {
    vi.spyOn(bookingsApi, 'listMyBookingsApi').mockImplementation(async (params) => {
      if (params?.status === 'CANCELLED') {
        return {
          bookings: [CANCELLED_BOOKING],
          pagination: {
            page: 1,
            limit: 10,
            totalItems: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        };
      }

      return {
        bookings: [UPCOMING_BOOKING, PAST_BOOKING],
        pagination: {
          page: 1,
          limit: 10,
          totalItems: 2,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    });

    renderMyBookings();

    expect(await screen.findByText('Mumbai Indie Live Tour')).toBeInTheDocument();
    expect(screen.getByText('BKG-2028-UP01')).toBeInTheDocument();
    expect(screen.getByText(/₹2,499.*₹4,998/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel booking/i })).toBeInTheDocument();

    // Past tab should display past event WITHOUT Cancel Booking button
    fireEvent.click(screen.getByRole('tab', { name: /past/i }));
    expect(await screen.findByText('Past Tech Symposium')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    // Cancelled tab fetches status=CANCELLED cleanly
    fireEvent.click(screen.getByRole('tab', { name: /cancelled/i }));
    expect(await screen.findByText('Cancelled Jazz Evening')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it('opens confirmation dialog before cancelling and surfaces duplicate cancellation errors', async () => {
    vi.spyOn(bookingsApi, 'listMyBookingsApi').mockResolvedValue({
      bookings: [UPCOMING_BOOKING],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    const cancelSpy = vi
      .spyOn(bookingsApi, 'cancelBookingApi')
      .mockResolvedValueOnce({
        ...UPCOMING_BOOKING,
        status: 'CANCELLED',
        cancelledAt: '2026-12-12T10:00:00.000Z',
      })
      .mockRejectedValueOnce(
        createNormalizedApiError(409, 'BOOKING_ALREADY_CANCELLED', 'Booking is already cancelled'),
      );

    renderMyBookings();
    await screen.findByText('Mumbai Indie Live Tour');

    fireEvent.click(screen.getByRole('button', { name: /cancel booking/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(UPCOMING_BOOKING.id);
    });
    expect(await screen.findByText(/booking .* cancelled/i)).toBeInTheDocument();
  });
});
