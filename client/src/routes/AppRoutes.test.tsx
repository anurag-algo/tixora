import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../services/bookingsApi';
import * as eventsApi from '../services/eventsApi';
import { useAuthStore } from '../store/authStore';
import { AppRoutes } from './AppRoutes';

function renderWithRoute(initialEntry: string) {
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
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AppRoutes and MainLayout routing', () => {
  beforeEach(() => {
    useAuthStore.getState().reset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders HomePage inside MainLayout with Navbar and Footer at /', async () => {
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

    renderWithRoute('/');

    expect(
      await screen.findByRole('heading', {
        name: /live events worth remembering\. one ticket away\./i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /skip to main content/i })).toBeInTheDocument();
    expect(document.title).toBe('Tixora — Every Event. One Ticket Away.');
  });

  it('renders EventDetailsPage, EventsPage, booking placeholder, auth placeholders, and 404 routes cleanly', async () => {
    vi.spyOn(eventsApi, 'fetchPublishedEvents').mockResolvedValueOnce({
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

    renderWithRoute('/events');
    expect(
      await screen.findByRole('heading', { name: /explore live events/i }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Explore Events | Tixora');

    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockResolvedValueOnce({
      id: '11111111-1111-1111-1111-111111111111',
      code: 'EVT-2026-INDIE',
      name: 'Prateek Kuhad Live in Mumbai',
      description: 'Concert in Mumbai.',
      venue: 'NSCI Dome · Mumbai',
      category: 'Concerts',
      eventDateTime: '2028-12-19T14:30:00.000Z',
      ticketPrice: '249900',
      totalSeats: 500,
      availableSeats: 40,
      status: 'PUBLISHED',
    });

    renderWithRoute('/events/11111111-1111-1111-1111-111111111111');
    expect(
      await screen.findByRole('heading', { name: 'Prateek Kuhad Live in Mumbai' }),
    ).toBeInTheDocument();
    cleanup();

    act(() => {
      useAuthStore.getState().setSession('user-jwt', {
        id: '11111111-1111-1111-1111-111111111111',
        name: 'Ananya Sharma',
        email: 'ananya@example.com',
        role: 'USER',
        createdAt: '2026-12-01T00:00:00.000Z',
      });
    });

    vi.spyOn(eventsApi, 'fetchPublishedEventById').mockResolvedValueOnce({
      id: '11111111-1111-1111-1111-111111111111',
      code: 'EVT-2026-INDIE',
      name: 'Prateek Kuhad Live in Mumbai',
      description: 'Concert in Mumbai.',
      venue: 'NSCI Dome · Mumbai',
      category: 'Concerts',
      eventDateTime: '2028-12-19T14:30:00.000Z',
      ticketPrice: '249900',
      totalSeats: 500,
      availableSeats: 40,
      status: 'PUBLISHED',
    });

    renderWithRoute('/events/11111111-1111-1111-1111-111111111111/book');
    expect(
      await screen.findByRole('heading', { name: /review & confirm booking/i }),
    ).toBeInTheDocument();
    cleanup();

    act(() => {
      useAuthStore.getState().reset();
    });

    renderWithRoute('/login');
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /create account/i })).toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(document.title).toBe('Sign In | Tixora');
    cleanup();

    renderWithRoute('/register');
    expect(
      screen.getByRole('heading', { name: /create your tixora account/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(document.title).toBe('Create Account | Tixora');
    cleanup();

    act(() => {
      useAuthStore.getState().setSession('user-jwt', {
        id: '11111111-1111-1111-1111-111111111111',
        name: 'Ananya Sharma',
        email: 'ananya@example.com',
        role: 'USER',
        createdAt: '2026-12-01T00:00:00.000Z',
      });
    });

    vi.spyOn(bookingsApi, 'listMyBookingsApi').mockResolvedValueOnce({
      bookings: [],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    renderWithRoute('/my-bookings');
    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
    cleanup();

    renderWithRoute('/non-existent-path');
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
