import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../services/eventsApi';
import type { PublicDiscoveryEvent } from '../types/event';
import { EventsPage } from './EventsPage';

const MOCK_EVENTS: PublicDiscoveryEvent[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    code: 'EVT-2026-MUM',
    name: 'Prateek Kuhad Live in Mumbai',
    description: 'Acoustic concert in Mumbai.',
    venue: 'NSCI Dome · Mumbai',
    category: 'Concerts',
    eventDateTime: '2026-12-19T14:30:00.000Z',
    ticketPrice: '249900',
    totalSeats: 1500,
    availableSeats: 40,
    status: 'PUBLISHED',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    code: 'EVT-2026-BLR',
    name: 'Bengaluru Cloud & AI Summit',
    description: 'Annual tech conference.',
    venue: 'BIEC · Bengaluru',
    category: 'Conferences',
    eventDateTime: '2026-12-24T04:00:00.000Z',
    ticketPrice: '499900',
    totalSeats: 800,
    availableSeats: 210,
    status: 'PUBLISHED',
  },
];

function LocationEcho() {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
}

function renderEventsPage(initialEntry = '/events') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path="/events"
            element={
              <>
                <EventsPage />
                <LocationEcho />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('EventsPage (/events) discovery, URL sync, and states', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders loading skeletons then live published events linking to /events/:id', async () => {
    let resolveEvents!: (value: Awaited<ReturnType<typeof eventsApi.fetchPublishedEvents>>) => void;
    const pendingPromise = new Promise<Awaited<ReturnType<typeof eventsApi.fetchPublishedEvents>>>(
      (resolve) => {
        resolveEvents = resolve;
      },
    );
    vi.spyOn(eventsApi, 'fetchPublishedEvents').mockReturnValue(pendingPromise);

    renderEventsPage();

    expect(screen.getByRole('status', { name: /loading events/i })).toHaveAttribute(
      'aria-busy',
      'true',
    );

    resolveEvents({
      events: MOCK_EVENTS,
      pagination: {
        page: 1,
        limit: 9,
        totalItems: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    expect(await screen.findByText('Prateek Kuhad Live in Mumbai')).toBeInTheDocument();
    expect(screen.getByText('Bengaluru Cloud & AI Summit')).toBeInTheDocument();

    const links = screen.getAllByRole('link', { name: /get tickets/i });
    expect(links[0]).toHaveAttribute('href', `/events/${MOCK_EVENTS[0]!.id}`);
  });

  it('hydrates filters from URL search params and invokes searchPublishedEvents with backend params', async () => {
    const searchSpy = vi.spyOn(eventsApi, 'searchPublishedEvents').mockResolvedValue({
      events: [MOCK_EVENTS[0]!],
      pagination: {
        page: 1,
        limit: 9,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    renderEventsPage(
      '/events?q=Mumbai&category=Concerts&minRupees=500&sortBy=ticketPrice&sortOrder=desc',
    );

    expect(await screen.findByText('Prateek Kuhad Live in Mumbai')).toBeInTheDocument();
    expect(searchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        q: 'Mumbai',
        category: 'Concerts',
        minPrice: '50000',
        sortBy: 'ticketPrice',
        sortOrder: 'desc',
        page: 1,
        limit: 9,
      }),
    );
  });

  it('syncs search, filter, sort, pagination, and clear filters into URL query parameters', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEvents').mockResolvedValue({
      events: MOCK_EVENTS,
      pagination: {
        page: 1,
        limit: 9,
        totalItems: 18,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      },
    });

    const searchSpy = vi.spyOn(eventsApi, 'searchPublishedEvents').mockResolvedValue({
      events: [MOCK_EVENTS[1]!],
      pagination: {
        page: 1,
        limit: 9,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    renderEventsPage('/events');
    await screen.findByText('Prateek Kuhad Live in Mumbai');

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('page=2');
    });

    fireEvent.change(screen.getByLabelText(/venue or city/i), {
      target: { value: 'Bengaluru' },
    });
    fireEvent.submit(screen.getByRole('search'));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          venue: 'Bengaluru',
          page: 1,
        }),
      );
      expect(screen.getByTestId('location-search')).toHaveTextContent('venue=Bengaluru');
    });

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('');
    });
  });

  it('renders empty search state with Reset filters button and retryable API error state', async () => {
    const searchSpy = vi
      .spyOn(eventsApi, 'searchPublishedEvents')
      .mockRejectedValueOnce(new Error('Search service unavailable'))
      .mockResolvedValueOnce({
        events: [],
        pagination: {
          page: 1,
          limit: 9,
          totalItems: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });

    renderEventsPage('/events?q=UnknownEvent');

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Search service unavailable')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledTimes(2);
    });

    expect(await screen.findByText(/no matching events found/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
  });
});
