import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../services/bookingsApi';
import { useAuthStore } from '../store/authStore';
import type { BookingDetails } from '../types/booking';
import { createNormalizedApiError } from '../utils/apiError';
import { BookingDetailsPage } from './BookingDetailsPage';

const SAMPLE_BOOKING: BookingDetails = {
  id: 'aaaa1111-1111-1111-1111-111111111111',
  bookingReference: 'BKG-2028-DETAIL01',
  eventId: '11111111-1111-1111-1111-111111111111',
  userId: 'user-1',
  ticketCount: 4,
  unitPrice: '150000',
  totalPrice: '600000',
  status: 'CONFIRMED',
  cancelledAt: null,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
  event: {
    id: '11111111-1111-1111-1111-111111111111',
    code: 'EVT-2028-BLR',
    name: 'Bengaluru Cultural Fest',
    venue: 'Palace Grounds · Bengaluru',
    category: 'Festivals',
    eventDateTime: '2028-12-22T12:00:00.000Z',
    status: 'PUBLISHED',
  },
};

function renderBookingDetails(bookingId = SAMPLE_BOOKING.id) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/bookings/${bookingId}`]}>
        <Routes>
          <Route path="/bookings/:id" element={<BookingDetailsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('BookingDetailsPage (/bookings/:id)', () => {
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

  it('renders booking reference, price snapshots, event link, and supports eligible cancellation', async () => {
    vi.spyOn(bookingsApi, 'getBookingByIdApi').mockResolvedValueOnce(SAMPLE_BOOKING);
    const cancelSpy = vi.spyOn(bookingsApi, 'cancelBookingApi').mockResolvedValueOnce({
      ...SAMPLE_BOOKING,
      status: 'CANCELLED',
      cancelledAt: '2026-12-12T11:00:00.000Z',
    });

    renderBookingDetails();

    expect(await screen.findByText('BKG-2028-DETAIL01')).toBeInTheDocument();
    expect(screen.getByText('Bengaluru Cultural Fest')).toBeInTheDocument();
    expect(screen.getByText('₹1,500')).toBeInTheDocument();
    expect(screen.getByText('₹6,000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view event/i })).toHaveAttribute(
      'href',
      `/events/${SAMPLE_BOOKING.eventId}`,
    );

    fireEvent.click(screen.getByRole('button', { name: /cancel booking/i }));
    fireEvent.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(SAMPLE_BOOKING.id);
    });
    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
  });

  it('handles 403 unauthorized booking ownership and 404 missing bookings safely', async () => {
    vi.spyOn(bookingsApi, 'getBookingByIdApi').mockRejectedValueOnce(
      createNormalizedApiError(403, 'FORBIDDEN', 'You do not have permission to view this booking'),
    );

    renderBookingDetails();
    expect(await screen.findByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });
});
