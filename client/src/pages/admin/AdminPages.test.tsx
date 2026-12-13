import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../routes/AppRoutes';
import * as adminApi from '../../services/adminApi';
import { useAuthStore } from '../../store/authStore';
import type {
  AdminBookingListItem,
  AdminDashboardMetrics,
  AdminEventBookingReportData,
  AdminEventListItem,
} from '../../types/admin';
import { createNormalizedApiError } from '../../utils/apiError';

const MOCK_DASHBOARD: AdminDashboardMetrics = {
  events: {
    total: 5,
    active: 4,
    archived: 1,
    byStatus: { DRAFT: 1, PUBLISHED: 2, CANCELLED: 1, COMPLETED: 1 },
  },
  bookings: { total: 8, confirmed: 6, cancelled: 2 },
  tickets: { totalSold: 18 },
  bookingValue: { totalPaise: '4498200' },
};

const DRAFT_EVENT: AdminEventListItem = {
  id: '11111111-1111-1111-1111-111111111111',
  code: 'EVT-2028-DRFT',
  name: 'Pune Indie Draft Night',
  venue: 'Bal Gandharva · Pune',
  category: 'Concerts',
  eventDateTime: '2028-12-20T14:00:00.000Z',
  ticketPrice: '199900',
  totalSeats: 200,
  availableSeats: 200,
  status: 'DRAFT',
  isArchived: false,
  deletedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  bookingSummary: {
    totalBookings: 0,
    confirmedBookings: 0,
    cancelledBookings: 0,
    confirmedTickets: 0,
    cancelledTickets: 0,
    confirmedBookingValuePaise: '0',
  },
};

const PUBLISHED_EVENT: AdminEventListItem = {
  ...DRAFT_EVENT,
  id: '22222222-2222-2222-2222-222222222222',
  code: 'EVT-2028-PUB1',
  name: 'Mumbai Symphony Live',
  venue: 'NCPA · Mumbai',
  status: 'PUBLISHED',
  totalSeats: 300,
  availableSeats: 250,
  bookingSummary: {
    totalBookings: 2,
    confirmedBookings: 2,
    cancelledBookings: 0,
    confirmedTickets: 50,
    cancelledTickets: 0,
    confirmedBookingValuePaise: '9995000',
  },
};

const ADMIN_BOOKING: AdminBookingListItem = {
  id: 'bbbb1111-1111-1111-1111-111111111111',
  bookingReference: 'BKG-2028-ADM01',
  eventId: PUBLISHED_EVENT.id,
  userId: 'cust-1',
  ticketCount: 3,
  unitPrice: '199900',
  totalPrice: '599700',
  status: 'CONFIRMED',
  cancelledAt: null,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
  customer: {
    id: 'cust-1',
    name: 'Ananya Sharma',
    email: 'ananya@example.com',
    role: 'USER',
  },
  event: {
    id: PUBLISHED_EVENT.id,
    code: PUBLISHED_EVENT.code,
    name: PUBLISHED_EVENT.name,
    venue: PUBLISHED_EVENT.venue,
    category: PUBLISHED_EVENT.category,
    eventDateTime: PUBLISHED_EVENT.eventDateTime,
    status: PUBLISHED_EVENT.status,
  },
};

const EVENT_REPORT: AdminEventBookingReportData = {
  event: PUBLISHED_EVENT,
  summary: {
    ...PUBLISHED_EVENT.bookingSummary,
    filteredTicketTotal: 3,
  },
  bookings: [ADMIN_BOOKING],
  pagination: {
    page: 1,
    limit: 10,
    totalItems: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
};

function renderAdminRoute(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Admin Application (/admin/*)', () => {
  beforeEach(() => {
    useAuthStore.getState().setSession('admin-jwt', {
      id: 'admin-1',
      name: 'Vikram Admin',
      email: 'admin@example.com',
      role: 'ADMIN',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().reset();
  });

  it('blocks non-ADMIN users from /admin routes with 403 access denied', () => {
    useAuthStore.getState().setSession('user-jwt', {
      id: 'user-1',
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      role: 'USER',
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    renderAdminRoute('/admin');
    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
  });

  it('renders AdminDashboard metrics and clearly distinguishes confirmed booking value from collected revenue', async () => {
    vi.spyOn(adminApi, 'getAdminDashboardApi').mockResolvedValueOnce(MOCK_DASHBOARD);

    renderAdminRoute('/admin');

    expect(await screen.findByText('₹44,982', undefined, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText(/18/)).toBeInTheDocument();
    expect(screen.getByText(/not collected revenue/i)).toBeInTheDocument();
    expect(screen.getByText('DRAFT')).toBeInTheDocument();
    expect(screen.getByText('PUBLISHED')).toBeInTheDocument();
  });

  it('supports listing, creating, publishing, adding seats, updating capacity, and archiving error handling on /admin/events', async () => {
    vi.spyOn(adminApi, 'listAdminEventsApi').mockResolvedValue({
      events: [DRAFT_EVENT, PUBLISHED_EVENT],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    const createSpy = vi.spyOn(adminApi, 'createAdminEventApi').mockResolvedValueOnce({
      ...DRAFT_EVENT,
      id: '33333333-3333-3333-3333-333333333333',
      name: 'Bengaluru Tech Night',
      description: 'An evening showcase of engineering talks and live electronic performances.',
      ticketPrice: 99900,
      createdById: 'admin-1',
    });

    const publishSpy = vi.spyOn(adminApi, 'updateAdminEventStatusApi').mockResolvedValueOnce({
      ...DRAFT_EVENT,
      description: 'An evening showcase of engineering talks and live electronic performances.',
      status: 'PUBLISHED',
      ticketPrice: 199900,
      createdById: 'admin-1',
    });

    const addSeatsSpy = vi.spyOn(adminApi, 'addAdminEventSeatsApi').mockResolvedValueOnce({
      ...PUBLISHED_EVENT,
      description: 'High-energy live tour performance in Mumbai.',
      totalSeats: 350,
      availableSeats: 300,
      ticketPrice: 199900,
      createdById: 'admin-1',
    });

    const archiveSpy = vi
      .spyOn(adminApi, 'archiveAdminEventApi')
      .mockRejectedValueOnce(
        createNormalizedApiError(
          409,
          'EVENT_HAS_CONFIRMED_BOOKINGS',
          'Cannot archive an event with confirmed bookings',
        ),
      );

    renderAdminRoute('/admin/events');

    expect(
      await screen.findByText('Pune Indie Draft Night', undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Mumbai Symphony Live')).toBeInTheDocument();

    // Create Event Modal
    fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    fireEvent.change(screen.getByLabelText(/event name/i), {
      target: { value: 'Bengaluru Tech Night' },
    });
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: 'Full day developer engineering talks and demos.' },
    });
    fireEvent.change(screen.getByLabelText(/^venue$/i), {
      target: { value: 'BIEC · Bengaluru' },
    });
    fireEvent.change(screen.getByLabelText(/^category$/i), {
      target: { value: 'Conferences' },
    });
    fireEvent.change(screen.getByLabelText(/date & time/i), {
      target: { value: '2028-12-25T18:00' },
    });
    fireEvent.change(screen.getByLabelText(/ticket price \(₹\)/i), {
      target: { value: '999' },
    });
    fireEvent.change(screen.getByLabelText(/total seats/i), {
      target: { value: '400' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save event/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Bengaluru Tech Night',
          ticketPrice: 99900,
          totalSeats: 400,
        }),
      );
    });

    // Publish draft event
    fireEvent.click(screen.getByRole('button', { name: /publish/i }));
    await waitFor(() => {
      expect(publishSpy).toHaveBeenCalledWith(DRAFT_EVENT.id, 'PUBLISHED');
    });

    // Add seats to published event
    const addSeatsButtons = screen.getAllByRole('button', { name: /manage seats/i });
    fireEvent.click(addSeatsButtons[1]!);
    fireEvent.change(screen.getByLabelText(/additional seats/i), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(addSeatsSpy).toHaveBeenCalledWith(PUBLISHED_EVENT.id, 50);
    });

    // Archive confirmed-booking event -> shows 409 error inside dialog
    const archiveButtons = screen.getAllByRole('button', { name: /archive/i });
    fireEvent.click(archiveButtons[1]!);
    fireEvent.click(screen.getByRole('button', { name: /confirm archive/i }));

    await waitFor(() => {
      expect(archiveSpy).toHaveBeenCalledWith(PUBLISHED_EVENT.id);
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /cannot archive an event with confirmed bookings/i,
    );
  });

  it('renders AdminBookingsPage with filters and AdminEventReportPage with ticket totals', async () => {
    const bookingsSpy = vi.spyOn(adminApi, 'listAdminBookingsApi').mockResolvedValue({
      bookings: [ADMIN_BOOKING],
      pagination: {
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
    vi.spyOn(adminApi, 'getAdminEventBookingReportApi').mockResolvedValue(EVENT_REPORT);

    renderAdminRoute('/admin/bookings');

    expect(
      await screen.findByText('BKG-2028-ADM01', undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Ananya Sharma')).toBeInTheDocument();
    expect(screen.getByText('ananya@example.com')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/booking status/i), { target: { value: 'CANCELLED' } });
    fireEvent.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(bookingsSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'CANCELLED',
        }),
      );
    });

    cleanup();
    renderAdminRoute(`/admin/events/${PUBLISHED_EVENT.id}/bookings`);

    expect(
      await screen.findByText('Mumbai Symphony Live', undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/filtered tickets/i)).toBeInTheDocument();
    expect(screen.getByText('BKG-2028-ADM01')).toBeInTheDocument();
  });
});
