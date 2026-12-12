import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../services/eventsApi';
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
  });

  it('renders clean placeholder screens for upcoming batches and 404 routes', () => {
    renderWithRoute('/events/11111111-1111-1111-1111-111111111111');
    expect(screen.getByRole('heading', { name: /event details/i })).toBeInTheDocument();

    renderWithRoute('/login');
    expect(screen.getByRole('heading', { name: /sign in to tixora/i })).toBeInTheDocument();

    renderWithRoute('/my-bookings');
    expect(screen.getByRole('heading', { name: /my bookings/i })).toBeInTheDocument();

    renderWithRoute('/non-existent-path');
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
