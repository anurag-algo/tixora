import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../services/eventsApi';
import type { PublicDiscoveryEvent } from '../types/event';
import { EventDetailsPage } from './EventDetailsPage';

const FUTURE_EVENT: PublicDiscoveryEvent = {
  id: '11111111-1111-1111-1111-111111111111',
  code: 'EVT-2026-INDIE',
  name: 'Prateek Kuhad Live in Mumbai',
  description: 'Full acoustic concert with live string accompaniment in Mumbai.',
  venue: 'NSCI Dome · Mumbai',
  category: 'Concerts',
  eventDateTime: '2028-12-19T14:30:00.000Z',
  ticketPrice: '249900',
  totalSeats: 500,
  availableSeats: 12,
  status: 'PUBLISHED',
};

function renderEventDetails(eventId = FUTURE_EVENT.id) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <Routes>
          <Route path="/events/:id" element={<EventDetailsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('EventDetailsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders loading skeleton first, then full event details and updates ticket total on quantity change', async () => {
    let resolveEvent!: (event: PublicDiscoveryEvent) => void;
    const pendingPromise = new Promise<PublicDiscoveryEvent>((resolve) => {
      resolveEvent = resolve;
    });
    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockReturnValue(pendingPromise);

    renderEventDetails();

    expect(screen.getByRole('status', { name: /loading event details/i })).toHaveAttribute(
      'aria-busy',
      'true',
    );

    resolveEvent(FUTURE_EVENT);

    expect(
      await screen.findByRole('heading', { name: 'Prateek Kuhad Live in Mumbai' }),
    ).toBeInTheDocument();
    expect(screen.getByText('EVT-2026-INDIE')).toBeInTheDocument();
    expect(screen.getByText('NSCI Dome · Mumbai')).toBeInTheDocument();
    expect(screen.getAllByText(/12 of 500 seats available/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('₹2,499').length).toBeGreaterThan(0);

    const bookLink = screen.getByRole('link', { name: /book tickets/i });
    expect(bookLink).toHaveAttribute('href', `/events/${FUTURE_EVENT.id}/book?quantity=1`);

    fireEvent.click(screen.getByRole('button', { name: /increase ticket quantity/i }));

    expect(screen.getByText('₹4,998')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /book tickets/i })).toHaveAttribute(
      'href',
      `/events/${FUTURE_EVENT.id}/book?quantity=2`,
    );
  });

  it('renders unavailable state and blocks booking navigation when event is sold out', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockResolvedValue({
      ...FUTURE_EVENT,
      availableSeats: 0,
    });

    renderEventDetails();

    expect((await screen.findAllByText('Sold Out')).length).toBeGreaterThan(0);
    expect(screen.getByText(/all tickets for this event have been booked/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /book tickets/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /unavailable/i })).toBeDisabled();
  });

  it('renders unavailable state when event start time has already passed', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockResolvedValue({
      ...FUTURE_EVENT,
      eventDateTime: '2020-01-01T10:00:00.000Z',
    });

    renderEventDetails();

    expect((await screen.findAllByText('Event Started')).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/booking has closed because this event has already started/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /book tickets/i })).not.toBeInTheDocument();
  });

  it('renders dedicated 404 state when event is missing or ID is invalid', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockRejectedValue({
      response: { status: 404, data: { message: 'Event not found' } },
    });

    renderEventDetails('00000000-0000-0000-0000-000000000000');

    expect(await screen.findByRole('heading', { name: /event not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /explore live events/i })).toHaveAttribute(
      'href',
      '/events',
    );
  });

  it('renders accessible error state with retry action on transient failures', async () => {
    const fetchSpy = vi
      .spyOn(eventsApi, 'fetchPublishedEventById')
      .mockRejectedValueOnce(new Error('Connection timed out'))
      .mockResolvedValueOnce(FUTURE_EVENT);

    renderEventDetails();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Connection timed out')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
    expect(
      await screen.findByRole('heading', { name: 'Prateek Kuhad Live in Mumbai' }),
    ).toBeInTheDocument();
  });
});
