import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../services/bookingsApi';
import * as eventsApi from '../services/eventsApi';
import { useAuthStore } from '../store/authStore';
import type { BookingDetails } from '../types/booking';
import type { PublicDiscoveryEvent } from '../types/event';
import { createNormalizedApiError } from '../utils/apiError';
import { BookingPage } from './BookingPage';

const BOOKABLE_EVENT: PublicDiscoveryEvent = {
  id: '11111111-1111-1111-1111-111111111111',
  code: 'EVT-2026-MUM',
  name: 'Prateek Kuhad Live in Mumbai',
  description: 'Acoustic live tour in Mumbai.',
  venue: 'NSCI Dome · Mumbai',
  category: 'Concerts',
  eventDateTime: '2028-12-19T14:30:00.000Z',
  ticketPrice: '249900',
  totalSeats: 500,
  availableSeats: 25,
  status: 'PUBLISHED',
};

const CONFIRMED_BOOKING: BookingDetails = {
  id: 'aaaa1111-1111-1111-1111-111111111111',
  bookingReference: 'BKG-2028-99887766',
  eventId: BOOKABLE_EVENT.id,
  userId: '22222222-2222-2222-2222-222222222222',
  ticketCount: 10,
  unitPrice: '249900',
  totalPrice: '2499000',
  status: 'CONFIRMED',
  cancelledAt: null,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
  event: {
    id: BOOKABLE_EVENT.id,
    code: BOOKABLE_EVENT.code,
    name: BOOKABLE_EVENT.name,
    venue: BOOKABLE_EVENT.venue,
    category: BOOKABLE_EVENT.category,
    eventDateTime: BOOKABLE_EVENT.eventDateTime,
    status: BOOKABLE_EVENT.status,
  },
};

function ConfirmationRouteProbe() {
  const location = useLocation();
  return <div data-testid="booking-confirmed-route">{location.pathname}</div>;
}

function renderBookingPage(initialEntry = `/events/${BOOKABLE_EVENT.id}/book?quantity=2`) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/events/:id/book" element={<BookingPage />} />
          <Route path="/bookings/:id/confirmation" element={<ConfirmationRouteProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('BookingPage (/events/:id/book)', () => {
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
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().reset();
  });

  it('validates booking quantity boundaries (0, 1, 10, 11) and omits fake payment forms', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockResolvedValueOnce(BOOKABLE_EVENT);

    renderBookingPage(`/events/${BOOKABLE_EVENT.id}/book?quantity=1`);

    expect(
      await screen.findByRole('heading', { name: /review & confirm booking/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/payments are not implemented in v1/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/card number/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/add to wallet/i)).not.toBeInTheDocument();

    const qtyInput = screen.getByLabelText(/ticket quantity/i) as HTMLInputElement;
    expect(qtyInput.value).toBe('1');
    expect(screen.getByTestId('booking-total-price')).toHaveTextContent('₹2,499');

    fireEvent.change(qtyInput, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByText(/ticket count must be at least 1/i)).toBeInTheDocument();

    fireEvent.change(qtyInput, { target: { value: '11' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByText(/ticket count cannot exceed 10/i)).toBeInTheDocument();

    fireEvent.change(qtyInput, { target: { value: '10' } });
    expect(screen.getByTestId('booking-total-price')).toHaveTextContent('₹24,990');
  });

  it('submits valid booking with Idempotency-Key and navigates to confirmation page', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockResolvedValueOnce(BOOKABLE_EVENT);
    const bookSpy = vi
      .spyOn(bookingsApi, 'createBookingApi')
      .mockResolvedValueOnce(CONFIRMED_BOOKING);

    renderBookingPage(`/events/${BOOKABLE_EVENT.id}/book?quantity=10`);

    await screen.findByRole('heading', { name: /review & confirm booking/i });
    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledWith(
        BOOKABLE_EVENT.id,
        10,
        expect.stringMatching(/^[0-9a-f-]{16,}$/i),
      );
    });

    expect(await screen.findByTestId('booking-confirmed-route')).toHaveTextContent(
      `/bookings/${CONFIRMED_BOOKING.id}/confirmation`,
    );
  });

  it('surfaces insufficient inventory and idempotency conflict errors cleanly', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockResolvedValue(BOOKABLE_EVENT);
    const bookSpy = vi
      .spyOn(bookingsApi, 'createBookingApi')
      .mockRejectedValueOnce(
        createNormalizedApiError(409, 'INSUFFICIENT_SEATS', 'Insufficient tickets available'),
      )
      .mockRejectedValueOnce(
        createNormalizedApiError(
          409,
          'IDEMPOTENCY_KEY_CONFLICT',
          'Idempotency key has already been used for a different request',
        ),
      );

    renderBookingPage(`/events/${BOOKABLE_EVENT.id}/book?quantity=2`);

    await screen.findByRole('heading', { name: /review & confirm booking/i });
    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Insufficient tickets available');

    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));
    await waitFor(() => {
      expect(bookSpy).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /idempotency key has already been used/i,
    );
  });

  it('blocks booking when event has insufficient availability or is already sold out', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockResolvedValueOnce({
      ...BOOKABLE_EVENT,
      availableSeats: 0,
    });

    renderBookingPage(`/events/${BOOKABLE_EVENT.id}/book?quantity=1`);

    expect(await screen.findByText(/booking is closed/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /confirm booking/i })).not.toBeInTheDocument();
  });
});
