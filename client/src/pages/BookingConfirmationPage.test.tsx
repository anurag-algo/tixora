import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../services/bookingsApi';
import { useAuthStore } from '../store/authStore';
import type { BookingDetails } from '../types/booking';
import { BookingConfirmationPage } from './BookingConfirmationPage';

const CONFIRMED_BOOKING: BookingDetails = {
  id: 'aaaa1111-1111-1111-1111-111111111111',
  bookingReference: 'BKG-2028-XY12ZW34',
  eventId: '11111111-1111-1111-1111-111111111111',
  userId: '22222222-2222-2222-2222-222222222222',
  ticketCount: 3,
  unitPrice: '199900',
  totalPrice: '599700',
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

function renderConfirmation(bookingId = CONFIRMED_BOOKING.id) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/bookings/${bookingId}/confirmation`]}>
        <Routes>
          <Route path="/bookings/:id/confirmation" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('BookingConfirmationPage (/bookings/:id/confirmation)', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession('customer-jwt', {
      id: '22222222-2222-2222-2222-222222222222',
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      role: 'USER',
      createdAt: '2026-12-01T10:00:00.000Z',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().reset();
  });

  it('displays confirmed booking reference, INR snapshots, honest V1 notice, and navigation links', async () => {
    vi.spyOn(bookingsApi, 'getBookingByIdApi').mockResolvedValueOnce(CONFIRMED_BOOKING);

    renderConfirmation();

    expect(
      await screen.findByRole('heading', { name: /your booking is confirmed/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('BKG-2028-XY12ZW34').length).toBeGreaterThan(0);
    expect(screen.getByText('3 Tickets')).toBeInTheDocument();
    expect(screen.getByText('₹1,999')).toBeInTheDocument();
    expect(screen.getByText('₹5,997')).toBeInTheDocument();
    expect(
      screen.getByText(/confirmed directly by the tixora booking system/i),
    ).toBeInTheDocument();

    expect(screen.queryByText(/total paid/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/add to wallet/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/download pdf/i)).not.toBeInTheDocument();

    expect(screen.getByRole('link', { name: /view my bookings/i })).toHaveAttribute(
      'href',
      '/my-bookings',
    );
    expect(screen.getByRole('link', { name: /event details/i })).toHaveAttribute(
      'href',
      `/events/${CONFIRMED_BOOKING.eventId}`,
    );
  });

  it('renders 404 / error state cleanly when confirmation record cannot be loaded', async () => {
    vi.spyOn(bookingsApi, 'getBookingByIdApi').mockRejectedValueOnce({
      response: {
        status: 404,
        data: { error: { code: 'BOOKING_NOT_FOUND', message: 'Booking not found' } },
      },
    });

    renderConfirmation('00000000-0000-0000-0000-000000000000');

    expect(await screen.findByRole('heading', { name: /booking not found/i })).toBeInTheDocument();
  });
});
