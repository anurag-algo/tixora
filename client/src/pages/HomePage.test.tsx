import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../services/eventsApi';
import type { PublicDiscoveryEvent } from '../types/event';
import { HomePage } from './HomePage';

const MOCK_LIVE_EVENTS: PublicDiscoveryEvent[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    code: 'EVT-2026-MUM',
    name: 'Prateek Kuhad Live in Mumbai',
    description: 'Arena acoustic tour in Mumbai.',
    venue: 'NSCI Dome · Mumbai',
    category: 'Concerts',
    eventDateTime: '2026-12-19T14:30:00.000Z',
    ticketPrice: '249900',
    totalSeats: 1500,
    availableSeats: 12,
    status: 'PUBLISHED',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    code: 'EVT-2026-BLR',
    name: 'Bengaluru Cloud & AI Summit',
    description: 'Developer conference for software engineers.',
    venue: 'BIEC · Bengaluru',
    category: 'Conferences',
    eventDateTime: '2026-12-24T04:00:00.000Z',
    ticketPrice: '499900',
    totalSeats: 800,
    availableSeats: 240,
    status: 'PUBLISHED',
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    code: 'EVT-2026-DEL',
    name: 'Sunburn Winter Arena Delhi',
    description: 'Electronic music festival night.',
    venue: 'JLN Stadium · New Delhi',
    category: 'Festivals',
    eventDateTime: '2026-12-28T12:30:00.000Z',
    ticketPrice: '349900',
    totalSeats: 4000,
    availableSeats: 950,
    status: 'PUBLISHED',
  },
];

function renderHomePage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('HomePage discovery and Stitch layout', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders loading skeletons before API resolves, then renders real published events in INR', async () => {
    let resolveEvents!: (value: Awaited<ReturnType<typeof eventsApi.fetchPublishedEvents>>) => void;
    const pendingPromise = new Promise<Awaited<ReturnType<typeof eventsApi.fetchPublishedEvents>>>(
      (resolve) => {
        resolveEvents = resolve;
      },
    );

    const fetchSpy = vi.spyOn(eventsApi, 'fetchPublishedEvents').mockReturnValue(pendingPromise);

    renderHomePage();

    expect(screen.getAllByRole('status', { name: /loading events/i }).length).toBeGreaterThan(0);

    resolveEvents({
      events: MOCK_LIVE_EVENTS,
      pagination: {
        page: 1,
        limit: 6,
        totalItems: 3,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    expect(await screen.findAllByText('Prateek Kuhad Live in Mumbai')).not.toHaveLength(0);
    expect(fetchSpy).toHaveBeenCalledWith({
      page: 1,
      limit: 6,
      sortBy: 'eventDateTime',
      sortOrder: 'asc',
    });
    expect(screen.getAllByText('NSCI Dome · Mumbai').length).toBeGreaterThan(0);
    expect(screen.getAllByText('From ₹2,499').length).toBeGreaterThan(0);
    expect(screen.getAllByText('From ₹4,999').length).toBeGreaterThan(0);
    const ticketLinks = screen.getAllByRole('link', { name: /get tickets/i });
    expect(ticketLinks[0]).toHaveAttribute('href', `/events/${MOCK_LIVE_EVENTS[0]!.id}`);
    expect(screen.queryByText(/unsupported|wallet|transfer/i)).not.toBeInTheDocument();
  });

  it('renders accessible API error state with working retry action', async () => {
    const fetchSpy = vi
      .spyOn(eventsApi, 'fetchPublishedEvents')
      .mockRejectedValueOnce(new Error('Service unavailable'))
      .mockResolvedValue({
        events: MOCK_LIVE_EVENTS,
        pagination: {
          page: 1,
          limit: 6,
          totalItems: 3,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });

    renderHomePage();

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThan(0);
    expect(screen.getAllByText(/service unavailable/i).length).toBeGreaterThan(0);

    const retryButtons = screen.getAllByRole('button', { name: /try again/i });
    fireEvent.click(retryButtons[0]!);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findAllByText('Prateek Kuhad Live in Mumbai')).not.toHaveLength(0);
  });

  it('keeps sample data isolated when catalog is empty and allows opt-in sample preview', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEvents').mockResolvedValue({
      events: [],
      pagination: {
        page: 1,
        limit: 6,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    renderHomePage();

    expect(await screen.findByText(/no upcoming events published yet/i)).toBeInTheDocument();
    expect(screen.queryByText('Monsoon Echoes: Indie Night Live')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /preview sample indian lineup/i }));

    expect(screen.getByText(/sample preview mode/i)).toBeInTheDocument();
    expect(screen.getAllByText('Monsoon Echoes: Indie Night Live').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sample Preview').length).toBeGreaterThan(0);
  });

  it('submits hero search with city and updates filter chips via searchPublishedEvents API', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEvents').mockResolvedValue({
      events: MOCK_LIVE_EVENTS,
      pagination: {
        page: 1,
        limit: 6,
        totalItems: 3,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    const searchSpy = vi.spyOn(eventsApi, 'searchPublishedEvents').mockResolvedValue({
      events: [MOCK_LIVE_EVENTS[0]!],
      pagination: {
        page: 1,
        limit: 6,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    renderHomePage();
    await screen.findAllByText('Prateek Kuhad Live in Mumbai');

    const searchInput = screen.getByLabelText(/search events, artists, or venues/i);
    const citySelect = screen.getByLabelText('City');

    fireEvent.change(searchInput, { target: { value: 'Prateek' } });
    fireEvent.change(citySelect, { target: { value: 'Mumbai' } });
    fireEvent.click(screen.getByRole('button', { name: /find events/i }));

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          q: 'Prateek',
          venue: 'Mumbai',
        }),
      );
    });

    const festivalsChip = screen.getByRole('button', { name: 'Festivals', pressed: false });
    fireEvent.click(festivalsChip);

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          category: 'Festivals',
        }),
      );
    });
  });

  it('supports sorting, pagination controls, and resetting empty filtered results', async () => {
    const fetchSpy = vi.spyOn(eventsApi, 'fetchPublishedEvents').mockResolvedValue({
      events: MOCK_LIVE_EVENTS,
      pagination: {
        page: 1,
        limit: 6,
        totalItems: 12,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      },
    });

    const searchSpy = vi.spyOn(eventsApi, 'searchPublishedEvents').mockResolvedValue({
      events: [],
      pagination: {
        page: 1,
        limit: 6,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    renderHomePage();
    await screen.findAllByText('Prateek Kuhad Live in Mumbai');

    fireEvent.change(screen.getByLabelText('Sort'), {
      target: { value: 'ticketPrice:asc' },
    });

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          sortBy: 'ticketPrice',
          sortOrder: 'asc',
          page: 1,
        }),
      );
    });

    const nextButton = await screen.findByRole('button', { name: 'Next' });
    fireEvent.click(nextButton);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 2,
        }),
      );
    });

    fireEvent.change(screen.getByLabelText(/search events, artists, or venues/i), {
      target: { value: 'NonExistentQuery' },
    });
    fireEvent.click(screen.getByRole('button', { name: /find events/i }));

    expect(await screen.findByText(/no matching events found/i)).toBeInTheDocument();
    expect(searchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        q: 'NonExistentQuery',
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
  });
});
